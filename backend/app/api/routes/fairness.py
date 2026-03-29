from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_optional_user
from app.models.user import User
from app.models.prediction import PredictionLog
from app.models.ml_model import MLModel
from app.models.metric import MetricSnapshot
from app.schemas.metric import FairnessRequest, FairnessResult
from app.services.fairness.bias_detector import compute_fairness_metrics

router = APIRouter()


@router.post("/compute", response_model=list[FairnessResult])
async def compute_fairness(
    payload: FairnessRequest,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    # Verify model
    result = await db.execute(select(MLModel).where(MLModel.id == payload.model_id))
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    # Get predictions with actuals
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
        raise HTTPException(status_code=404, detail="No predictions with actuals in window")

    fairness_results = compute_fairness_metrics(
        predictions, payload.protected_attribute, payload.metrics, payload.model_id
    )

    # Save as metric snapshots
    for fr in fairness_results:
        snapshot = MetricSnapshot(
            model_id=payload.model_id,
            metric_type="fairness",
            metric_name=fr.metric_name,
            metric_value=fr.metric_value,
            details={"protected_attribute": fr.protected_attribute, "group_metrics": fr.group_metrics},
            window_start=window_start,
            window_end=window_end,
        )
        db.add(snapshot)

    await db.flush()
    return fairness_results
