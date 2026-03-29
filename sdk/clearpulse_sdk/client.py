"""
ClearPulse Python SDK for logging predictions and managing models.

Usage:
    from clearpulse_sdk import ClearPulseClient

    client = ClearPulseClient(base_url="http://localhost:8000", api_token="your-token")

    # Register a model
    model = client.create_model(
        name="fraud_detector",
        version="1.0",
        model_type="classification",
        input_schema={"features": [{"name": "amount", "type": "numeric"}]},
    )

    # Log predictions
    client.log(model_id=model["id"], inputs={"amount": 150.0}, outputs={"class": 0, "probability": 0.12})

    # Batch log
    client.log_batch(model_id=model["id"], predictions=[...])

    # Update actuals
    client.update_actuals([{"request_id": "req-123", "actual": {"class": 0}}])
"""
import time
import uuid
from typing import Any

import httpx


class ClearPulseClient:
    def __init__(self, base_url: str = "http://localhost:8000", api_token: str | None = None):
        self.base_url = base_url.rstrip("/")
        self.headers = {}
        if api_token:
            self.headers["Authorization"] = f"Bearer {api_token}"

    def _url(self, path: str) -> str:
        return f"{self.base_url}/api/v1{path}"

    def _request(self, method: str, path: str, **kwargs) -> dict:
        with httpx.Client(headers=self.headers, timeout=30) as client:
            response = client.request(method, self._url(path), **kwargs)
            response.raise_for_status()
            if response.status_code == 204:
                return {}
            return response.json()

    # ── Auth ──────────────────────────────────────────────────

    def login(self, email: str, password: str) -> str:
        """Login and set the token. Returns the access token."""
        data = self._request("POST", "/auth/login", json={"email": email, "password": password})
        self.headers["Authorization"] = f"Bearer {data['access_token']}"
        return data["access_token"]

    def register(self, email: str, username: str, password: str) -> dict:
        return self._request("POST", "/auth/register", json={
            "email": email, "username": username, "password": password,
        })

    # ── Models ────────────────────────────────────────────────

    def create_model(self, name: str, version: str, model_type: str, input_schema: dict, **kwargs) -> dict:
        return self._request("POST", "/models/", json={
            "name": name, "version": version, "model_type": model_type,
            "input_schema": input_schema, **kwargs,
        })

    def list_models(self) -> list[dict]:
        return self._request("GET", "/models/")

    def get_model(self, model_id: int) -> dict:
        return self._request("GET", f"/models/{model_id}")

    # ── Predictions ───────────────────────────────────────────

    def log(
        self,
        model_id: int,
        inputs: dict,
        outputs: dict,
        actual: dict | None = None,
        segment: str | None = None,
        request_id: str | None = None,
    ) -> dict:
        """Log a single prediction."""
        start = time.time()
        request_id = request_id or str(uuid.uuid4())
        result = self._request("POST", "/ingest/predictions", json={
            "model_id": model_id,
            "input_data": inputs,
            "prediction": outputs,
            "actual": actual,
            "request_id": request_id,
            "segment": segment,
            "latency_ms": round((time.time() - start) * 1000, 2),
        })
        return result

    def log_batch(self, model_id: int, predictions: list[dict[str, Any]]) -> dict:
        """
        Log a batch of predictions.
        Each item: {"inputs": {...}, "outputs": {...}, "actual": {...} | None, "segment": str | None}
        """
        batch = []
        for pred in predictions:
            batch.append({
                "model_id": model_id,
                "input_data": pred["inputs"],
                "prediction": pred["outputs"],
                "actual": pred.get("actual"),
                "request_id": pred.get("request_id", str(uuid.uuid4())),
                "segment": pred.get("segment"),
            })
        return self._request("POST", "/ingest/predictions/batch", json={"predictions": batch})

    def update_actuals(self, actuals: list[dict]) -> dict:
        """Update actuals for logged predictions. Each: {"request_id": "...", "actual": {...}}"""
        return self._request("POST", "/ingest/actuals", json=actuals)

    # ── Baseline ──────────────────────────────────────────────

    def upload_baseline(self, model_id: int, name: str, data: list[dict], description: str | None = None) -> dict:
        return self._request("POST", "/drift/baseline", json={
            "model_id": model_id, "name": name, "description": description, "data": data,
        })

    # ── Analysis ──────────────────────────────────────────────

    def compute_drift(self, model_id: int, window_hours: int = 24) -> list[dict]:
        return self._request("POST", "/drift/compute", json={"model_id": model_id, "window_hours": window_hours})

    def compute_performance(self, model_id: int, metrics: list[str] | None = None, window_hours: int = 24) -> dict:
        return self._request("POST", "/monitoring/performance/compute", json={
            "model_id": model_id, "metrics": metrics or ["accuracy", "precision", "recall", "f1"],
            "window_hours": window_hours,
        })

    def compute_fairness(self, model_id: int, protected_attribute: str, window_hours: int = 24) -> list[dict]:
        return self._request("POST", "/fairness/compute", json={
            "model_id": model_id, "protected_attribute": protected_attribute, "window_hours": window_hours,
        })

    def explain(self, model_id: int, prediction_id: int, method: str = "shap") -> dict:
        return self._request("POST", "/explain/", json={
            "model_id": model_id, "prediction_id": prediction_id, "method": method,
        })

    # ── Dashboard ─────────────────────────────────────────────

    def dashboard_overview(self) -> dict:
        return self._request("GET", "/dashboard/overview")

    def model_summary(self, model_id: int, hours: int = 24) -> dict:
        return self._request("GET", f"/dashboard/model-summary/{model_id}", params={"hours": hours})

    # ── Alerts ────────────────────────────────────────────────

    def create_alert(self, **kwargs) -> dict:
        return self._request("POST", "/alerts/rules", json=kwargs)

    def list_alerts(self, model_id: int | None = None) -> list[dict]:
        params = {"model_id": model_id} if model_id else {}
        return self._request("GET", "/alerts/rules", params=params)

    def list_alert_events(self, model_id: int | None = None) -> list[dict]:
        params = {"model_id": model_id} if model_id else {}
        return self._request("GET", "/alerts/events", params=params)
