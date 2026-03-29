from datetime import datetime
from pydantic import BaseModel


class MetricSnapshotResponse(BaseModel):
    id: int
    model_id: int
    metric_type: str
    metric_name: str
    metric_value: float
    details: dict | None
    segment: str | None
    window_start: datetime
    window_end: datetime
    computed_at: datetime

    model_config = {"from_attributes": True}


class DriftRequest(BaseModel):
    model_id: int
    window_hours: int = 24


class DriftResult(BaseModel):
    model_id: int
    feature_name: str
    drift_type: str  # psi, ks_test, chi_squared
    drift_score: float
    is_drifted: bool
    threshold: float
    window_start: datetime
    window_end: datetime


class PerformanceRequest(BaseModel):
    model_id: int
    window_hours: int = 24
    metrics: list[str] = ["accuracy", "precision", "recall", "f1"]


class ExplainRequest(BaseModel):
    model_id: int
    prediction_id: int
    method: str = "shap"  # shap, lime


class ExplainResult(BaseModel):
    prediction_id: int
    method: str
    feature_importances: dict  # {"feature_name": importance_value}
    base_value: float | None = None


class FairnessRequest(BaseModel):
    model_id: int
    protected_attribute: str
    window_hours: int = 24
    metrics: list[str] = ["demographic_parity", "equalized_odds", "disparate_impact"]


class FairnessResult(BaseModel):
    model_id: int
    protected_attribute: str
    metric_name: str
    metric_value: float
    group_metrics: dict  # {"male": 0.8, "female": 0.75}
    is_fair: bool
    threshold: float


class BaselineUpload(BaseModel):
    model_id: int
    name: str
    description: str | None = None
    data: list[dict]  # list of row dicts
