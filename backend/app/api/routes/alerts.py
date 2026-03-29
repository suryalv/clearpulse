from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_optional_user
from app.models.user import User
from app.models.alert import AlertRule, AlertEvent
from app.schemas.alert import AlertRuleCreate, AlertRuleResponse, AlertEventResponse

router = APIRouter()


@router.post("/rules", response_model=AlertRuleResponse, status_code=status.HTTP_201_CREATED)
async def create_alert_rule(
    payload: AlertRuleCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    rule = AlertRule(**payload.model_dump(), created_by=current_user.id)
    db.add(rule)
    await db.flush()
    await db.refresh(rule)
    return rule


@router.get("/rules", response_model=list[AlertRuleResponse])
async def list_alert_rules(
    model_id: int | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    query = select(AlertRule)
    if model_id:
        query = query.where(AlertRule.model_id == model_id)
    result = await db.execute(query.order_by(AlertRule.created_at.desc()))
    return result.scalars().all()


@router.delete("/rules/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_alert_rule(
    rule_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    result = await db.execute(select(AlertRule).where(AlertRule.id == rule_id))
    rule = result.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="Alert rule not found")
    await db.delete(rule)


@router.patch("/rules/{rule_id}/toggle", response_model=AlertRuleResponse)
async def toggle_alert_rule(
    rule_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    result = await db.execute(select(AlertRule).where(AlertRule.id == rule_id))
    rule = result.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="Alert rule not found")
    rule.is_active = not rule.is_active
    await db.flush()
    await db.refresh(rule)
    return rule


@router.get("/events", response_model=list[AlertEventResponse])
async def list_alert_events(
    model_id: int | None = Query(None),
    acknowledged: bool | None = Query(None),
    limit: int = Query(50),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    query = select(AlertEvent)
    if model_id:
        query = query.where(AlertEvent.model_id == model_id)
    if acknowledged is not None:
        query = query.where(AlertEvent.acknowledged == acknowledged)
    result = await db.execute(query.order_by(AlertEvent.triggered_at.desc()).limit(limit))
    return result.scalars().all()


@router.patch("/events/{event_id}/acknowledge")
async def acknowledge_event(
    event_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_optional_user),
):
    await db.execute(update(AlertEvent).where(AlertEvent.id == event_id).values(acknowledged=True))
    return {"acknowledged": True}
