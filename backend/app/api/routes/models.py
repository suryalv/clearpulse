from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_optional_user
from app.models.user import User
from app.models.ml_model import MLModel
from app.schemas.ml_model import ModelCreate, ModelUpdate, ModelResponse

router = APIRouter()


@router.post("/", response_model=ModelResponse, status_code=status.HTTP_201_CREATED)
async def create_model(
    payload: ModelCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    model = MLModel(**payload.model_dump(), owner_id=current_user.id)
    db.add(model)
    await db.flush()
    await db.refresh(model)
    return model


@router.get("/", response_model=list[ModelResponse])
async def list_models(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    result = await db.execute(select(MLModel).order_by(MLModel.created_at.desc()))
    return result.scalars().all()


@router.get("/{model_id}", response_model=ModelResponse)
async def get_model(
    model_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    result = await db.execute(select(MLModel).where(MLModel.id == model_id))
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    return model


@router.patch("/{model_id}", response_model=ModelResponse)
async def update_model(
    model_id: int,
    payload: ModelUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    result = await db.execute(select(MLModel).where(MLModel.id == model_id))
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(model, key, value)

    await db.flush()
    await db.refresh(model)
    return model


@router.delete("/{model_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_model(
    model_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    result = await db.execute(select(MLModel).where(MLModel.id == model_id))
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    await db.delete(model)
