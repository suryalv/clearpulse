from datetime import datetime
from pydantic import BaseModel


class AlertRuleCreate(BaseModel):
    model_id: int
    name: str
    description: str | None = None
    metric_type: str  # performance, drift, fairness, traffic
    metric_name: str
    condition: str  # gt, lt, gte, lte, eq
    threshold: float
    notification_channels: dict = {}
    cooldown_minutes: int = 60


class AlertRuleResponse(BaseModel):
    id: int
    model_id: int
    name: str
    description: str | None
    metric_type: str
    metric_name: str
    condition: str
    threshold: float
    notification_channels: dict
    is_active: bool
    cooldown_minutes: int
    created_by: int
    created_at: datetime

    model_config = {"from_attributes": True}


class AlertEventResponse(BaseModel):
    id: int
    rule_id: int
    model_id: int
    metric_value: float
    threshold: float
    message: str
    severity: str
    acknowledged: bool
    triggered_at: datetime

    model_config = {"from_attributes": True}
