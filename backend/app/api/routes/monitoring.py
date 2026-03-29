from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_optional_user
from app.models.user import User
from app.models.prediction import PredictionLog
from app.models.metric import MetricSnapshot
from app.schemas.metric import MetricSnapshotResponse, PerformanceRequest
from app.services.monitor.performance import compute_performance_metrics

router = APIRouter()


@router.post("/performance/compute")
async def compute_performance(
    payload: PerformanceRequest,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    window_end = datetime.now(timezone.utc)
    window_start = window_end - timedelta(hours=payload.window_hours)

    result = await db.execute(
        select(PredictionLog).where(
            PredictionLog.model_id == payload.model_id,
            PredictionLog.timestamp >= window_start,
            PredictionLog.timestamp <= window_end,
            PredictionLog.actual.isnot(None),
        )
    )
    predictions = result.scalars().all()

    if not predictions:
        raise HTTPException(status_code=404, detail="No predictions with actuals found in window")

    metrics = compute_performance_metrics(predictions, payload.metrics)

    # Save snapshots
    snapshots = []
    for name, value in metrics.items():
        snapshot = MetricSnapshot(
            model_id=payload.model_id,
            metric_type="performance",
            metric_name=name,
            metric_value=value,
            window_start=window_start,
            window_end=window_end,
        )
        db.add(snapshot)
        snapshots.append({"metric_name": name, "metric_value": value})

    await db.flush()
    return {"model_id": payload.model_id, "window_hours": payload.window_hours, "metrics": snapshots}


@router.get("/metrics/{model_id}", response_model=list[MetricSnapshotResponse])
async def get_metrics(
    model_id: int,
    metric_type: str | None = Query(None),
    hours: int = Query(24),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    since = datetime.now(timezone.utc) - timedelta(hours=hours)
    query = select(MetricSnapshot).where(
        MetricSnapshot.model_id == model_id,
        MetricSnapshot.computed_at >= since,
    )
    if metric_type:
        query = query.where(MetricSnapshot.metric_type == metric_type)

    query = query.order_by(MetricSnapshot.computed_at.desc())
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/traffic/{model_id}")
async def get_traffic(
    model_id: int,
    hours: int = Query(24),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    since = datetime.now(timezone.utc) - timedelta(hours=hours)

    # Total count
    count_result = await db.execute(
        select(func.count(PredictionLog.id)).where(
            PredictionLog.model_id == model_id,
            PredictionLog.timestamp >= since,
        )
    )
    total = count_result.scalar()

    # Avg latency
    latency_result = await db.execute(
        select(func.avg(PredictionLog.latency_ms)).where(
            PredictionLog.model_id == model_id,
            PredictionLog.timestamp >= since,
            PredictionLog.latency_ms.isnot(None),
        )
    )
    avg_latency = latency_result.scalar()

    return {
        "model_id": model_id,
        "window_hours": hours,
        "total_predictions": total,
        "avg_latency_ms": round(avg_latency, 2) if avg_latency else None,
    }
