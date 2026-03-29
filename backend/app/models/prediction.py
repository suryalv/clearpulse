from datetime import datetime, timezone
from sqlalchemy import Integer, DateTime, ForeignKey, JSON, Float, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class PredictionLog(Base):
    __tablename__ = "prediction_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    model_id: Mapped[int] = mapped_column(Integer, ForeignKey("ml_models.id"), nullable=False, index=True)

    # Input features as JSON
    input_data: Mapped[dict] = mapped_column(JSON, nullable=False)
    # Model output
    prediction: Mapped[dict] = mapped_column(JSON, nullable=False)  # {"class": 1, "probability": 0.87}
    # Ground truth (can be added later)
    actual: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    latency_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    request_id: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    segment: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)

    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True
    )
