from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_optional_user
from app.models.user import User
from app.models.prediction import PredictionLog
from app.models.ml_model import MLModel
from app.schemas.prediction import PredictionCreate, PredictionBatch, PredictionResponse, ActualUpdate

router = APIRouter()


@router.post("/predictions", response_model=PredictionResponse, status_code=status.HTTP_201_CREATED)
async def log_prediction(
    payload: PredictionCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    # Verify model exists
    result = await db.execute(select(MLModel).where(MLModel.id == payload.model_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Model not found")

    log = PredictionLog(
        **payload.model_dump(exclude={"timestamp"}),
        timestamp=payload.timestamp or datetime.now(timezone.utc),
    )
    db.add(log)
    await db.flush()
    await db.refresh(log)
    return log


@router.post("/predictions/batch", status_code=status.HTTP_201_CREATED)
async def log_predictions_batch(
    payload: PredictionBatch,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    logs = []
    for pred in payload.predictions:
        log = PredictionLog(
            **pred.model_dump(exclude={"timestamp"}),
            timestamp=pred.timestamp or datetime.now(timezone.utc),
        )
        db.add(log)
        logs.append(log)

    await db.flush()
    return {"ingested": len(logs)}


@router.post("/actuals")
async def update_actuals(
    payload: list[ActualUpdate],
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    updated = 0
    for item in payload:
        result = await db.execute(
            update(PredictionLog)
            .where(PredictionLog.request_id == item.request_id)
            .values(actual=item.actual)
        )
        updated += result.rowcount
    return {"updated": updated}
