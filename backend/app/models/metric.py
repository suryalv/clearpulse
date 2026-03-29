from datetime import datetime, timezone
from sqlalchemy import Integer, DateTime, ForeignKey, JSON, String, Float
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class MetricSnapshot(Base):
    """Stores periodic metric computations (performance, drift, fairness)."""
    __tablename__ = "metric_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    model_id: Mapped[int] = mapped_column(Integer, ForeignKey("ml_models.id"), nullable=False, index=True)

    metric_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)  # performance, drift, fairness
    metric_name: Mapped[str] = mapped_column(String(100), nullable=False)  # accuracy, psi, demographic_parity
    metric_value: Mapped[float] = mapped_column(Float, nullable=False)
    details: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # per-feature breakdown, etc.
    segment: Mapped[str | None] = mapped_column(String(100), nullable=True)

    window_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    window_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
