from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_optional_user
from app.models.user import User
from app.models.prediction import PredictionLog
from app.models.ml_model import MLModel
from app.models.dataset import BaselineDataset
from app.models.metric import MetricSnapshot
from app.schemas.metric import DriftRequest, DriftResult, BaselineUpload
from app.services.drift.detector import compute_drift

router = APIRouter()


@router.post("/baseline")
async def upload_baseline(
    payload: BaselineUpload,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    import pandas as pd
    import numpy as np

    # Verify model exists
    result = await db.execute(select(MLModel).where(MLModel.id == payload.model_id))
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    df = pd.DataFrame(payload.data)
    statistics = {}
    for col in df.columns:
        if df[col].dtype in [np.float64, np.int64, float, int]:
            hist, bin_edges = np.histogram(df[col].dropna(), bins=20)
            statistics[col] = {
                "mean": float(df[col].mean()),
                "std": float(df[col].std()),
                "min": float(df[col].min()),
                "max": float(df[col].max()),
                "histogram": hist.tolist(),
                "bin_edges": bin_edges.tolist(),
                "type": "numeric",
            }
        else:
            value_counts = df[col].value_counts().to_dict()
            statistics[col] = {
                "value_counts": {str(k): int(v) for k, v in value_counts.items()},
                "type": "categorical",
            }

    baseline = BaselineDataset(
        model_id=payload.model_id,
        name=payload.name,
        description=payload.description,
        statistics=statistics,
        row_count=len(df),
    )
    db.add(baseline)
    await db.flush()
    await db.refresh(baseline)
    return {"id": baseline.id, "features": list(statistics.keys()), "row_count": baseline.row_count}


@router.post("/compute", response_model=list[DriftResult])
async def compute_drift_endpoint(
    payload: DriftRequest,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    # Get baseline
    result = await db.execute(
        select(BaselineDataset)
        .where(BaselineDataset.model_id == payload.model_id)
        .order_by(BaselineDataset.uploaded_at.desc())
    )
    baseline = result.scalar_one_or_none()
    if not baseline:
        raise HTTPException(status_code=404, detail="No baseline dataset found. Upload one first.")

    # Get recent predictions
    window_end = datetime.now(timezone.utc)
    window_start = window_end - timedelta(hours=payload.window_hours)

    result = await db.execute(
        select(PredictionLog).where(
            PredictionLog.model_id == payload.model_id,
            PredictionLog.timestamp >= window_start,
            PredictionLog.timestamp <= window_end,
        )
    )
    predictions = result.scalars().all()

    if not predictions:
        raise HTTPException(status_code=404, detail="No predictions found in window")

    drift_results = compute_drift(baseline.statistics, predictions, window_start, window_end, payload.model_id)

    # Save as metric snapshots
    for dr in drift_results:
        snapshot = MetricSnapshot(
            model_id=payload.model_id,
            metric_type="drift",
            metric_name=f"{dr.drift_type}_{dr.feature_name}",
            metric_value=dr.drift_score,
            details={"feature": dr.feature_name, "is_drifted": dr.is_drifted, "threshold": dr.threshold},
            window_start=window_start,
            window_end=window_end,
        )
        db.add(snapshot)

    await db.flush()
    return drift_results
