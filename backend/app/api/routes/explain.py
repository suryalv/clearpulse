from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_optional_user
from app.models.user import User
from app.models.prediction import PredictionLog
from app.models.ml_model import MLModel
from app.schemas.metric import ExplainRequest, ExplainResult
from app.services.explain.explainer import compute_feature_importance

router = APIRouter()


@router.post("/", response_model=ExplainResult)
async def explain_prediction(
    payload: ExplainRequest,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    # Get prediction
    result = await db.execute(select(PredictionLog).where(PredictionLog.id == payload.prediction_id))
    prediction = result.scalar_one_or_none()
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")

    # Get model schema
    result = await db.execute(select(MLModel).where(MLModel.id == payload.model_id))
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    importances = compute_feature_importance(prediction.input_data, prediction.prediction, model.input_schema)

    return ExplainResult(
        prediction_id=prediction.id,
        method=payload.method,
        feature_importances=importances,
        base_value=None,
    )


@router.get("/feature-importance/{model_id}")
async def global_feature_importance(
    model_id: int,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    """Compute approximate global feature importance from recent predictions."""
    result = await db.execute(
        select(PredictionLog)
        .where(PredictionLog.model_id == model_id)
        .order_by(PredictionLog.timestamp.desc())
        .limit(limit)
    )
    predictions = result.scalars().all()
    if not predictions:
        raise HTTPException(status_code=404, detail="No predictions found")

    result = await db.execute(select(MLModel).where(MLModel.id == model_id))
    model = result.scalar_one_or_none()

    # Aggregate feature importances
    agg = {}
    count = 0
    for pred in predictions:
        importances = compute_feature_importance(pred.input_data, pred.prediction, model.input_schema)
        for feat, imp in importances.items():
            agg[feat] = agg.get(feat, 0.0) + abs(imp)
        count += 1

    if count > 0:
        agg = {k: round(v / count, 6) for k, v in agg.items()}

    sorted_features = dict(sorted(agg.items(), key=lambda x: x[1], reverse=True))
    return {"model_id": model_id, "sample_size": count, "feature_importances": sorted_features}
