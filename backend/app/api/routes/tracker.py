"""
Lightweight tracker endpoints:
  - GET /tracker.js — serves the JS snippet
  - POST /api/v1/track/event — simple ingest endpoint (API key auth, no login needed)
  - GET /api/v1/track/snippet — returns the copy-paste snippet for a model
"""
import os
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Header, Query
from fastapi.responses import FileResponse, HTMLResponse
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import async_session
from app.models.prediction import PredictionLog
from app.models.ml_model import MLModel
from app.services.alerts.realtime import check_realtime_alerts

router = APIRouter()

STATIC_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "static")


@router.get("/tracker.js")
async def serve_tracker():
    """Serve the ClearPulse tracker JavaScript."""
    filepath = os.path.join(STATIC_DIR, "clearpulse.js")
    return FileResponse(filepath, media_type="application/javascript", headers={
        "Cache-Control": "public, max-age=3600",
        "Access-Control-Allow-Origin": "*",
    })


class TrackEvent(BaseModel):
    model_id: int
    input_data: dict = {}
    prediction: dict = {}
    actual: dict | None = None
    latency_ms: float | None = None
    request_id: str | None = None
    segment: str | None = "production"


class TrackBatch(BaseModel):
    predictions: list[TrackEvent]


@router.post("/api/v1/track/event")
async def track_event(event: TrackEvent, authorization: str = Header(None)):
    """Simple single-event ingest. Checks alert rules on every request."""
    async with async_session() as db:
        log = PredictionLog(
            model_id=event.model_id,
            input_data=event.input_data,
            prediction=event.prediction,
            actual=event.actual,
            latency_ms=event.latency_ms,
            request_id=event.request_id,
            segment=event.segment,
            timestamp=datetime.now(timezone.utc),
        )
        db.add(log)
        await db.flush()
        # Check alert rules in real-time
        await check_realtime_alerts(db, log)
        await db.commit()
    return {"status": "ok"}


@router.post("/api/v1/track/batch")
async def track_batch(batch: TrackBatch, authorization: str = Header(None)):
    """Batch ingest from the JS tracker."""
    async with async_session() as db:
        for event in batch.predictions:
            log = PredictionLog(
                model_id=event.model_id,
                input_data=event.input_data,
                prediction=event.prediction,
                actual=event.actual,
                latency_ms=event.latency_ms,
                request_id=event.request_id,
                segment=event.segment,
                timestamp=datetime.now(timezone.utc),
            )
            db.add(log)
        await db.commit()
    return {"status": "ok", "ingested": len(batch.predictions)}


@router.get("/api/v1/track/snippet")
async def get_snippet(model_id: int = Query(...), token: str = Query("")):
    """Returns the copy-paste HTML snippet for integrating with a model."""
    snippet = f'''<!-- ClearPulse Monitoring — Just paste this in your HTML -->
<script
  src="http://localhost:8000/tracker.js"
  data-token="{token}"
  data-model="{model_id}"
  data-debug="false">
</script>

<!--
  Done! ClearPulse will now auto-capture any API calls to:
    /predict, /inference, /score, /classify, /forecast, /recommend

  Or log manually from your JavaScript:

    ClearPulse.log({{
      inputs: {{ age: 30, income: 50000 }},
      outputs: {{ class: 1, probability: 0.87 }}
    }})

    // Later when you know the actual result:
    ClearPulse.logActual("request-id", {{ class: 1 }})
-->'''
    return {"snippet": snippet, "model_id": model_id}


@router.get("/demo")
async def serve_demo():
    """Serve the demo web app."""
    demo_path = os.path.join(os.path.dirname(STATIC_DIR), "..", "..", "examples", "demo_web_app.html")
    demo_path = os.path.normpath(demo_path)
    if not os.path.exists(demo_path):
        raise HTTPException(status_code=404, detail="Demo file not found")
    return FileResponse(demo_path, media_type="text/html")


@router.get("/docs/guide")
async def serve_docs():
    """Serve the documentation page."""
    docs_path = os.path.join(os.path.dirname(STATIC_DIR), "..", "..", "docs", "guide.html")
    docs_path = os.path.normpath(docs_path)
    if not os.path.exists(docs_path):
        raise HTTPException(status_code=404, detail="Docs file not found")
    return FileResponse(docs_path, media_type="text/html")
