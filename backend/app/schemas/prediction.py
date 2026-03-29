from datetime import datetime
from pydantic import BaseModel


class PredictionCreate(BaseModel):
    model_id: int
    input_data: dict
    prediction: dict
    actual: dict | None = None
    latency_ms: float | None = None
    request_id: str | None = None
    segment: str | None = None
    timestamp: datetime | None = None


class PredictionBatch(BaseModel):
    predictions: list[PredictionCreate]


class PredictionResponse(BaseModel):
    id: int
    model_id: int
    input_data: dict
    prediction: dict
    actual: dict | None
    latency_ms: float | None
    request_id: str | None
    segment: str | None
    timestamp: datetime

    model_config = {"from_attributes": True}


class ActualUpdate(BaseModel):
    request_id: str
    actual: dict
