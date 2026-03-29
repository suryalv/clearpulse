from datetime import datetime, timezone
from sqlalchemy import Integer, DateTime, ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class BaselineDataset(Base):
    """Stores baseline/reference distributions for drift comparison."""
    __tablename__ = "baseline_datasets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    model_id: Mapped[int] = mapped_column(Integer, ForeignKey("ml_models.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Summary stats per feature for drift computation
    statistics: Mapped[dict] = mapped_column(JSON, nullable=False)  # {"feature_name": {"mean": ..., "std": ..., "histogram": [...]}}
    row_count: Mapped[int] = mapped_column(Integer, nullable=False)

    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
