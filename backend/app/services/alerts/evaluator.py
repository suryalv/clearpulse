"""
Alert evaluation engine. Checks metric snapshots against alert rules
and creates alert events when thresholds are breached.
"""
import operator
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.alert import AlertRule, AlertEvent
from app.models.metric import MetricSnapshot

OPERATORS = {
    "gt": operator.gt,
    "lt": operator.lt,
    "gte": operator.ge,
    "lte": operator.le,
    "eq": operator.eq,
}


async def evaluate_alerts(db: AsyncSession):
    """Check all active alert rules against latest metrics."""
    result = await db.execute(select(AlertRule).where(AlertRule.is_active == True))
    rules = result.scalars().all()

    for rule in rules:
        # Check cooldown
        last_event = await db.execute(
            select(AlertEvent)
            .where(AlertEvent.rule_id == rule.id)
            .order_by(AlertEvent.triggered_at.desc())
            .limit(1)
        )
        last = last_event.scalar_one_or_none()
        if last:
            cooldown_until = last.triggered_at + timedelta(minutes=rule.cooldown_minutes)
            if datetime.now(timezone.utc) < cooldown_until:
                continue

        # Get latest metric matching the rule
        metric_result = await db.execute(
            select(MetricSnapshot)
            .where(
                MetricSnapshot.model_id == rule.model_id,
                MetricSnapshot.metric_type == rule.metric_type,
                MetricSnapshot.metric_name == rule.metric_name,
            )
            .order_by(MetricSnapshot.computed_at.desc())
            .limit(1)
        )
        metric = metric_result.scalar_one_or_none()
        if not metric:
            continue

        # Evaluate condition
        op_func = OPERATORS.get(rule.condition)
        if op_func and op_func(metric.metric_value, rule.threshold):
            severity = "critical" if abs(metric.metric_value - rule.threshold) / max(rule.threshold, 0.001) > 0.5 else "warning"

            event = AlertEvent(
                rule_id=rule.id,
                model_id=rule.model_id,
                metric_value=metric.metric_value,
                threshold=rule.threshold,
                message=f"Alert '{rule.name}': {rule.metric_name} = {metric.metric_value:.4f} {rule.condition} {rule.threshold}",
                severity=severity,
            )
            db.add(event)

    await db.commit()
