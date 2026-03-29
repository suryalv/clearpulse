from datetime import datetime, timezone
from sqlalchemy import String, Integer, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class MLModel(Base):
    __tablename__ = "ml_models"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    version: Mapped[str] = mapped_column(String(50), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    model_type: Mapped[str] = mapped_column(String(50), nullable=False)  # classification, regression, ranking
    framework: Mapped[str | None] = mapped_column(String(50), nullable=True)  # sklearn, xgboost, pytorch, etc.

    # Schema: feature names, types, target column
    input_schema: Mapped[dict] = mapped_column(JSON, nullable=False)  # {"features": [{"name": "age", "type": "numeric"}, ...]}
    output_schema: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # {"predictions": [{"name": "score", "type": "numeric"}]}
    target_column: Mapped[str | None] = mapped_column(String(100), nullable=True)
    protected_attributes: Mapped[list | None] = mapped_column(JSON, nullable=True)  # ["gender", "race"]

    owner_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
