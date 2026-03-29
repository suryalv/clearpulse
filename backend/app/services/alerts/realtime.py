"""
Real-time alert evaluation — checks rules on every incoming request.
"""
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.alert import AlertRule, AlertEvent
from app.models.prediction import PredictionLog


async def check_realtime_alerts(db: AsyncSession, prediction: PredictionLog):
    """Check all active rules against a new prediction. Fires alerts immediately."""
    result = await db.execute(
        select(AlertRule).where(
            AlertRule.model_id == prediction.model_id,
            AlertRule.is_active == True,
        )
    )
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
            cooldown_until = last.triggered_at.replace(tzinfo=timezone.utc) + timedelta(minutes=rule.cooldown_minutes)
            if datetime.now(timezone.utc) < cooldown_until:
                continue

        # Evaluate rule against this prediction
        triggered = _evaluate_rule(rule, prediction)
        if triggered:
            event = AlertEvent(
                rule_id=rule.id,
                model_id=rule.model_id,
                metric_value=triggered["value"],
                threshold=rule.threshold,
                message=triggered["message"],
                severity=triggered["severity"],
            )
            db.add(event)


def _evaluate_rule(rule: AlertRule, prediction: PredictionLog) -> dict | None:
    """Check a single rule against a prediction. Returns alert info or None."""

    value = None
    label = rule.name

    # ── Latency rules ──────────────────────────
    if rule.metric_type == "latency" and prediction.latency_ms is not None:
        value = prediction.latency_ms

    # ── Response confidence / score ────────────
    elif rule.metric_type == "response_quality":
        if prediction.prediction:
            value = prediction.prediction.get("confidence") or prediction.prediction.get("probability") or prediction.prediction.get("score")

    # ── Input field rules ──────────────────────
    elif rule.metric_type == "input_field":
        if prediction.input_data and rule.metric_name in prediction.input_data:
            val = prediction.input_data[rule.metric_name]
            if isinstance(val, (int, float)):
                value = val

    # ── Output field rules ─────────────────────
    elif rule.metric_type == "output_field":
        if prediction.prediction and rule.metric_name in prediction.prediction:
            val = prediction.prediction[rule.metric_name]
            if isinstance(val, (int, float)):
                value = val

    # ── Evaluate condition ─────────────────────
    if value is None:
        return None

    ops = {
        "gt": lambda v, t: v > t,
        "lt": lambda v, t: v < t,
        "gte": lambda v, t: v >= t,
        "lte": lambda v, t: v <= t,
        "eq": lambda v, t: v == t,
    }
    condition_labels = {"gt": ">", "lt": "<", "gte": ">=", "lte": "<=", "eq": "="}

    op = ops.get(rule.condition)
    if op and op(value, rule.threshold):
        severity = "critical" if abs(value - rule.threshold) / max(abs(rule.threshold), 0.001) > 0.5 else "warning"
        return {
            "value": value,
            "severity": severity,
            "message": f"{label}: {rule.metric_name} is {value:.2f} ({condition_labels.get(rule.condition, rule.condition)} {rule.threshold})",
        }

    return None
