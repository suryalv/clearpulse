from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_optional_user
from app.models.user import User
from app.models.ml_model import MLModel
from app.models.prediction import PredictionLog
from app.models.metric import MetricSnapshot
from app.models.alert import AlertEvent

router = APIRouter()


@router.get("/overview")
async def dashboard_overview(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    """Main dashboard overview with counts and recent activity."""
    # Model count
    model_count = (await db.execute(select(func.count(MLModel.id)))).scalar()

    # Predictions last 24h
    since = datetime.now(timezone.utc) - timedelta(hours=24)
    pred_count = (await db.execute(
        select(func.count(PredictionLog.id)).where(PredictionLog.timestamp >= since)
    )).scalar()

    # Unacknowledged alerts
    alert_count = (await db.execute(
        select(func.count(AlertEvent.id)).where(AlertEvent.acknowledged == False)
    )).scalar()

    # Recent drift alerts
    drift_metrics = (await db.execute(
        select(MetricSnapshot)
        .where(MetricSnapshot.metric_type == "drift", MetricSnapshot.computed_at >= since)
        .order_by(MetricSnapshot.computed_at.desc())
        .limit(10)
    )).scalars().all()

    drift_summary = [
        {
            "model_id": m.model_id,
            "metric_name": m.metric_name,
            "value": m.metric_value,
            "is_drifted": m.details.get("is_drifted") if m.details else None,
            "computed_at": m.computed_at.isoformat(),
        }
        for m in drift_metrics
    ]

    return {
        "total_models": model_count,
        "predictions_24h": pred_count,
        "unacknowledged_alerts": alert_count,
        "recent_drift": drift_summary,
    }


@router.get("/model-summary/{model_id}")
async def model_summary(
    model_id: int,
    hours: int = Query(24),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    """Per-model summary: traffic, performance, drift, alerts."""
    since = datetime.now(timezone.utc) - timedelta(hours=hours)

    # Traffic
    pred_count = (await db.execute(
        select(func.count(PredictionLog.id)).where(
            PredictionLog.model_id == model_id, PredictionLog.timestamp >= since
        )
    )).scalar()

    avg_latency = (await db.execute(
        select(func.avg(PredictionLog.latency_ms)).where(
            PredictionLog.model_id == model_id,
            PredictionLog.timestamp >= since,
            PredictionLog.latency_ms.isnot(None),
        )
    )).scalar()

    # Latest performance metrics
    perf_metrics = (await db.execute(
        select(MetricSnapshot).where(
            MetricSnapshot.model_id == model_id,
            MetricSnapshot.metric_type == "performance",
            MetricSnapshot.computed_at >= since,
        ).order_by(MetricSnapshot.computed_at.desc()).limit(10)
    )).scalars().all()

    # Latest drift metrics
    drift_metrics = (await db.execute(
        select(MetricSnapshot).where(
            MetricSnapshot.model_id == model_id,
            MetricSnapshot.metric_type == "drift",
            MetricSnapshot.computed_at >= since,
        ).order_by(MetricSnapshot.computed_at.desc()).limit(20)
    )).scalars().all()

    # Latest fairness metrics
    fairness_metrics = (await db.execute(
        select(MetricSnapshot).where(
            MetricSnapshot.model_id == model_id,
            MetricSnapshot.metric_type == "fairness",
            MetricSnapshot.computed_at >= since,
        ).order_by(MetricSnapshot.computed_at.desc()).limit(10)
    )).scalars().all()

    # Recent alerts
    alerts = (await db.execute(
        select(AlertEvent).where(
            AlertEvent.model_id == model_id,
            AlertEvent.triggered_at >= since,
        ).order_by(AlertEvent.triggered_at.desc()).limit(10)
    )).scalars().all()

    def metric_to_dict(m):
        return {"name": m.metric_name, "value": m.metric_value, "computed_at": m.computed_at.isoformat()}

    return {
        "model_id": model_id,
        "window_hours": hours,
        "traffic": {
            "total_predictions": pred_count,
            "avg_latency_ms": round(avg_latency, 2) if avg_latency else None,
        },
        "performance": [metric_to_dict(m) for m in perf_metrics],
        "drift": [metric_to_dict(m) for m in drift_metrics],
        "fairness": [metric_to_dict(m) for m in fairness_metrics],
        "recent_alerts": [
            {"message": a.message, "severity": a.severity, "triggered_at": a.triggered_at.isoformat()}
            for a in alerts
        ],
    }
