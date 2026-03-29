from datetime import datetime
from pydantic import BaseModel


class FeatureSchema(BaseModel):
    name: str
    type: str  # numeric, categorical, boolean, text


class ModelCreate(BaseModel):
    name: str
    version: str
    description: str | None = None
    model_type: str  # classification, regression, ranking
    framework: str | None = None
    input_schema: dict  # {"features": [{"name": "age", "type": "numeric"}, ...]}
    output_schema: dict | None = None
    target_column: str | None = None
    protected_attributes: list[str] | None = None


class ModelUpdate(BaseModel):
    description: str | None = None
    version: str | None = None
    input_schema: dict | None = None
    output_schema: dict | None = None
    target_column: str | None = None
    protected_attributes: list[str] | None = None


class ModelResponse(BaseModel):
    id: int
    name: str
    version: str
    description: str | None
    model_type: str
    framework: str | None
    input_schema: dict
    output_schema: dict | None
    target_column: str | None
    protected_attributes: list[str] | None
    owner_id: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
