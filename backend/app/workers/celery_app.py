"""
Celery application for background tasks:
- Periodic alert evaluation
- Periodic drift computation
- Periodic performance metric computation
"""
import asyncio
from celery import Celery
from celery.schedules import crontab

from app.core.config import settings

celery_app = Celery(
    "clearpulse",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.beat_schedule = {
    "evaluate-alerts-every-5-min": {
        "task": "app.workers.celery_app.evaluate_alerts_task",
        "schedule": 300.0,
    },
}


def _run_async(coro):
    """Helper to run async code in Celery sync workers."""
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


@celery_app.task
def evaluate_alerts_task():
    """Periodic alert evaluation task."""
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
    from app.services.alerts.evaluator import evaluate_alerts

    async def _run():
        engine = create_async_engine(settings.DATABASE_URL)
        session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
        async with session_factory() as session:
            await evaluate_alerts(session)
        await engine.dispose()

    _run_async(_run())
