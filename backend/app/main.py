from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import engine, Base
from app.api.routes import auth, models, ingest, monitoring, drift, explain, fairness, alerts, dashboard, tracker, analytics, data_quality


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(models.router, prefix="/api/v1/models", tags=["Model Registry"])
app.include_router(ingest.router, prefix="/api/v1/ingest", tags=["Ingestion"])
app.include_router(monitoring.router, prefix="/api/v1/monitoring", tags=["Monitoring"])
app.include_router(drift.router, prefix="/api/v1/drift", tags=["Drift Detection"])
app.include_router(explain.router, prefix="/api/v1/explain", tags=["Explainability"])
app.include_router(fairness.router, prefix="/api/v1/fairness", tags=["Fairness"])
app.include_router(alerts.router, prefix="/api/v1/alerts", tags=["Alerts"])
app.include_router(dashboard.router, prefix="/api/v1/dashboard", tags=["Dashboard"])


app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["Analytics"])
app.include_router(data_quality.router, prefix="/api/v1/data-quality", tags=["Data Quality"])

# Tracker routes (no auth required — works with script tag)
app.include_router(tracker.router, tags=["Tracker"])


@app.get("/health")
async def health():
    return {"status": "ok", "service": settings.APP_NAME}
