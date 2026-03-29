# ClearPulse — AI Model Observability Platform

ClearPulse is an open-source ML model monitoring platform. It tracks drift, performance, fairness, data quality, latency, anomalies, and more — across any ML application.

Connect any app with a single script tag. No SDK install required.

---

## Quick Start

### 1. Start the Platform

```bash
cd clearpulse

# Backend
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 &

# Frontend
cd ../frontend
npm install
npm run dev &
```

### 2. Open the Dashboard

Go to **http://localhost:3000** — no login required.

### 3. Connect Your App

Add this one line to any web application:

```html
<script src="http://localhost:8000/tracker.js" data-model="MODEL_ID"></script>
```

That's it. Predictions are automatically captured and monitored.

---

## Table of Contents

- [Connecting Your Application](#connecting-your-application)
- [Dashboard Pages](#dashboard-pages)
- [API Reference](#api-reference)
- [Monitoring Parameters](#monitoring-parameters)
- [Architecture](#architecture)

---

## Connecting Your Application

There are three ways to connect, depending on your setup.

### Option A: Script Tag (Recommended — Zero Install)

Paste one line in your HTML. Works with any framework (React, Vue, Angular, plain HTML, anything).

```html
<script
  src="http://localhost:8000/tracker.js"
  data-model="MODEL_ID"
  data-debug="true">
</script>
```

**What happens automatically:**

- Intercepts all `fetch()` and `XMLHttpRequest` calls to ML endpoints
- Captures request body (inputs), response body (outputs), and latency
- Batches events and sends them to ClearPulse every 5 seconds
- No performance impact on your app — async, non-blocking

**Auto-detected endpoint patterns:**

```
/predict, /inference, /score, /classify, /forecast, /recommend, /api/ml, /model/
```

**Custom endpoints** — if your API uses different URLs:

```html
<script
  src="http://localhost:8000/tracker.js"
  data-model="MODEL_ID"
  data-endpoints="/api/my-predict,/api/risk-score">
</script>
```

**Manual logging** from JavaScript (when auto-capture doesn't apply):

```javascript
// Log a prediction
const requestId = ClearPulse.log({
  inputs: { age: 30, income: 50000, credit_score: 720 },
  outputs: { class: 1, probability: 0.87 }
})

// Later, when you know the actual outcome:
ClearPulse.logActual(requestId, { class: 1 })
```

**Script tag attributes:**

| Attribute | Required | Description |
|-----------|----------|-------------|
| `data-model` | Yes | Model ID from ClearPulse (see Model Registry) |
| `data-token` | No | API token (optional, all endpoints work without auth) |
| `data-endpoints` | No | Comma-separated list of API paths to auto-capture |
| `data-debug` | No | Set to `"true"` to see logs in browser console |
| `data-auto-capture` | No | Set to `"false"` to disable auto-interception |

### Option B: REST API (Any Language)

Send predictions directly via HTTP. Works from Python, Java, Go, Node.js, cURL — anything.

```bash
curl -X POST http://localhost:8000/api/v1/track/event \
  -H "Content-Type: application/json" \
  -d '{
    "model_id": 1,
    "input_data": {"age": 35, "income": 60000},
    "prediction": {"class": 1, "probability": 0.92},
    "latency_ms": 45.2,
    "segment": "production"
  }'
```

**Python:**

```python
import requests

requests.post("http://localhost:8000/api/v1/track/event", json={
    "model_id": 1,
    "input_data": {"age": 35, "income": 60000},
    "prediction": {"class": 1, "probability": 0.92},
})
```

**Node.js:**

```javascript
fetch("http://localhost:8000/api/v1/track/event", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    model_id: 1,
    input_data: { age: 35, income: 60000 },
    prediction: { class: 1, probability: 0.92 },
  })
})
```

### Option C: Python SDK (For ML Pipelines)

For backend ML services that want a richer integration.

```bash
pip install -e ./sdk
```

```python
from clearpulse_sdk import ClearPulseClient

client = ClearPulseClient(base_url="http://localhost:8000")

# Register a model
model = client.create_model(
    name="fraud_detector",
    version="1.0",
    model_type="classification",
    input_schema={"features": [
        {"name": "amount", "type": "numeric"},
        {"name": "category", "type": "categorical"},
    ]},
    protected_attributes=["gender"],
)

# Upload baseline data (for drift detection)
client.upload_baseline(
    model_id=model["id"],
    name="training_v1",
    data=[{"amount": 100, "category": "food"}, ...],  # list of dicts
)

# Log predictions
client.log(
    model_id=model["id"],
    inputs={"amount": 150, "category": "electronics"},
    outputs={"class": 0, "probability": 0.12},
)

# Run analyses
client.compute_drift(model_id=model["id"])
client.compute_performance(model_id=model["id"])
client.compute_fairness(model_id=model["id"], protected_attribute="gender")
```

---

## Dashboard Pages

### Dashboard (`/`)

Overview of all models. Shows:
- Total models, predictions in last 24h, active alerts
- Prediction volume area chart
- Drift status pie chart
- Recent drift detection results

### Model Registry (`/models`)

Register and manage ML models. Each model has:
- Name, version, type (classification/regression/ranking)
- Framework (sklearn, xgboost, pytorch, etc.)
- Input schema (feature names and types)
- Protected attributes (for fairness monitoring)

Click a model card to see its detail page with performance radar, drift bars, and alerts.

### Performance (`/performance`)

Compute and visualize model accuracy metrics:
- **Classification:** Accuracy, Precision, Recall, F1, AUC, Log Loss
- **Regression:** MSE, RMSE, MAE, R2

Displays as circular gauges, radar chart, bar comparison, and history timeline.

Requires predictions with ground truth (actuals).

### Drift Detection (`/drift`)

Compares production data against a baseline to detect distribution changes.

**Tests run per feature:**
- **Numeric features:** PSI (Population Stability Index), KS Test (Kolmogorov-Smirnov)
- **Categorical features:** Chi-Squared Test

Displays as bar charts, radar overlay, and detailed results table.

Requires a baseline dataset (uploaded once via SDK or API).

### Data Quality (`/data-quality`)

Checks data integrity on every prediction flowing in:
- **Null rate** per feature
- **Missing features** (not in payload)
- **Type mismatches** (expected numeric, got string)
- **Outlier detection** (IQR method per numeric feature)
- **Schema compliance** (unexpected features)
- **Quality score** (0-100)

No setup needed — works automatically on all logged predictions.

### Analytics (`/analytics`)

Deep operational analytics with five tabs:

**Overview** — Health score, total predictions, anomalies detected, traffic timeseries

**Latency** — P50, P75, P90, P95, P99 percentiles with histogram distribution

**Predictions** — Class balance pie chart, prediction score distribution histogram

**Health Trends** — Metric trend lines over 7 days showing improving/stable/degrading with percentage change

**Segments** — Traffic breakdown by segment (production, staging, A/B test groups, etc.)

### Fairness & Bias (`/fairness`)

Measures model fairness across protected demographic groups:
- **Demographic Parity** — positive prediction rates should be equal across groups
- **Equalized Odds** — true positive rates should be equal across groups
- **Disparate Impact** — ratio of rates (four-fifths rule: should be >= 0.8)

Displays as grouped bar chart, fairness ring gauges, and detailed table.

Requires: predictions with actuals + a protected attribute in the input data.

### Explainability (`/explainability`)

Understand what drives model predictions:
- **Local explanation** — feature importance for a single prediction (SHAP-style waterfall chart)
- **Global importance** — aggregated importance across recent predictions (horizontal bars + treemap)

### Alerts (`/alerts`)

Configure threshold-based monitoring rules:
- Set conditions on any metric (drift > 0.2, accuracy < 0.8, etc.)
- Toggle rules on/off
- View triggered events with severity (warning/critical)
- Acknowledge resolved alerts

### Connect App (`/integrate`)

Copy-paste integration snippets for your application. Select a model and get ready-to-use code for:
- Script tag (HTML)
- Auto-capture mode
- REST API (cURL, Python, Node.js)

---

## API Reference

Base URL: `http://localhost:8000`

All endpoints work without authentication.

### Models

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/models/` | Register a new model |
| `GET` | `/api/v1/models/` | List all models |
| `GET` | `/api/v1/models/{id}` | Get model details |
| `PATCH` | `/api/v1/models/{id}` | Update a model |
| `DELETE` | `/api/v1/models/{id}` | Delete a model |

### Ingestion

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/track/event` | Log a single prediction (simple) |
| `POST` | `/api/v1/track/batch` | Log a batch of predictions (simple) |
| `POST` | `/api/v1/ingest/predictions` | Log a prediction (full schema) |
| `POST` | `/api/v1/ingest/predictions/batch` | Log batch predictions |
| `POST` | `/api/v1/ingest/actuals` | Update ground truth for predictions |

### Drift

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/drift/baseline` | Upload baseline dataset |
| `POST` | `/api/v1/drift/compute` | Run drift detection |

### Performance

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/monitoring/performance/compute` | Compute metrics |
| `GET` | `/api/v1/monitoring/metrics/{model_id}` | Get metric history |
| `GET` | `/api/v1/monitoring/traffic/{model_id}` | Get traffic stats |

### Data Quality

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/data-quality/report/{model_id}` | Full quality report |

### Analytics

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/analytics/latency/{model_id}` | Latency percentiles |
| `GET` | `/api/v1/analytics/prediction-distribution/{model_id}` | Prediction distribution |
| `GET` | `/api/v1/analytics/traffic-timeseries/{model_id}` | Traffic over time |
| `GET` | `/api/v1/analytics/segment-analysis/{model_id}` | Breakdown by segment |
| `GET` | `/api/v1/analytics/anomalies/{model_id}` | Auto-detect anomalies |
| `GET` | `/api/v1/analytics/health-trend/{model_id}` | Metric trend analysis |

### Fairness

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/fairness/compute` | Compute fairness metrics |

### Explainability

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/explain/` | Explain a single prediction |
| `GET` | `/api/v1/explain/feature-importance/{model_id}` | Global feature importance |

### Alerts

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/alerts/rules` | Create alert rule |
| `GET` | `/api/v1/alerts/rules` | List alert rules |
| `PATCH` | `/api/v1/alerts/rules/{id}/toggle` | Enable/disable rule |
| `DELETE` | `/api/v1/alerts/rules/{id}` | Delete rule |
| `GET` | `/api/v1/alerts/events` | List triggered alerts |
| `PATCH` | `/api/v1/alerts/events/{id}/acknowledge` | Acknowledge alert |

### Dashboard

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/dashboard/overview` | Dashboard summary |
| `GET` | `/api/v1/dashboard/model-summary/{model_id}` | Per-model summary |

### Other

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/tracker.js` | JavaScript tracker file |
| `GET` | `/demo` | Demo web application |
| `GET` | `/health` | Health check |
| `GET` | `/docs` | Interactive API documentation (Swagger) |

Most `GET` endpoints accept `?hours=24` to control the time window.

---

## Monitoring Parameters

ClearPulse tracks 40+ monitoring parameters across 8 categories:

### Drift Detection (6 metrics)
| Metric | Type | Threshold |
|--------|------|-----------|
| PSI (Population Stability Index) | Numeric features | > 0.2 = drifted |
| KS Test (Kolmogorov-Smirnov) | Numeric features | p-value < 0.05 = drifted |
| Chi-Squared Test | Categorical features | p-value < 0.05 = drifted |

### Performance (10 metrics)
| Metric | Model Type |
|--------|------------|
| Accuracy | Classification |
| Precision | Classification |
| Recall | Classification |
| F1 Score | Classification |
| AUC-ROC | Classification |
| Log Loss | Classification |
| MSE | Regression |
| RMSE | Regression |
| MAE | Regression |
| R2 Score | Regression |

### Data Quality (8 metrics per feature)
| Metric | Description |
|--------|-------------|
| Null Rate | Percentage of null/missing values |
| Missing Rate | Feature absent from payload |
| Type Errors | Wrong data type vs schema |
| Outlier Count | Values outside 1.5x IQR |
| Outlier Rate | Percentage of outliers |
| Completeness | Percentage of valid values |
| Quality Score | Overall 0-100 score |
| Schema Compliance | Unexpected features detected |

### Latency (9 metrics)
| Metric | Description |
|--------|-------------|
| P50 (Median) | 50th percentile response time |
| P75 | 75th percentile |
| P90 | 90th percentile |
| P95 | 95th percentile |
| P99 | 99th percentile |
| Min / Max / Avg | Basic statistics |
| Std Dev | Latency variability |

### Fairness (3 metrics per protected attribute)
| Metric | Fair When |
|--------|-----------|
| Demographic Parity | Disparity < 0.1 |
| Equalized Odds | TPR disparity < 0.1 |
| Disparate Impact | Ratio >= 0.8 |

### Anomaly Detection (4 checks)
| Check | Method |
|-------|--------|
| Latency Spikes | IQR outlier detection |
| Traffic Drops | Last hour vs average comparison |
| Traffic Spikes | Last hour vs average comparison |
| Prediction Shift | Class rate change between time windows |

### Health Tracking (3 indicators per metric)
| Indicator | Description |
|-----------|-------------|
| Direction | Improving / Stable / Degrading |
| Change | Absolute value change |
| % Change | Percentage change over time |

### Explainability (2 modes)
| Mode | Description |
|------|-------------|
| Local | Per-prediction feature importance |
| Global | Aggregated importance across predictions |

---

## Architecture

```
┌─────────────────────┐
│   Your Application   │
│   (any language)     │
└──────────┬──────────┘
           │
           │  <script src="tracker.js">
           │  or POST /api/v1/track/event
           │
           ▼
┌──────────────────────┐     ┌───────────────────┐
│   ClearPulse Backend  │────▶│   SQLite Database  │
│   (FastAPI, Python)   │     │   (clearpulse.db)  │
│   Port 8000           │     └───────────────────┘
└──────────┬───────────┘
           │
           │  REST API
           │
           ▼
┌──────────────────────┐
│   ClearPulse Frontend │
│   (React, TypeScript) │
│   Port 3000           │
└──────────────────────┘
```

### Backend Stack
- **FastAPI** — async Python web framework
- **SQLAlchemy** — async ORM with SQLite (aiosqlite)
- **scikit-learn** — performance metrics
- **scipy** — statistical tests (KS, Chi-squared)
- **numpy / pandas** — data processing

### Frontend Stack
- **React 18** with TypeScript
- **Vite** — build tool
- **Ant Design** — UI components
- **Recharts** — charts (area, bar, pie, radar, treemap, line)
- **Zustand** — state management

### Project Structure

```
clearpulse/
├── backend/
│   ├── app/
│   │   ├── api/routes/       # All API endpoints
│   │   ├── core/             # Config, database, auth
│   │   ├── models/           # SQLAlchemy models
│   │   ├── schemas/          # Pydantic schemas
│   │   ├── services/         # Business logic
│   │   │   ├── drift/        # PSI, KS, Chi-squared
│   │   │   ├── monitor/      # Performance metrics
│   │   │   ├── explain/      # Feature importance
│   │   │   ├── fairness/     # Bias detection
│   │   │   └── alerts/       # Alert evaluation
│   │   └── static/           # tracker.js
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── pages/            # All dashboard pages
│       ├── components/       # Layout, shared components
│       ├── hooks/            # Custom React hooks
│       ├── stores/           # Zustand stores
│       └── styles/           # Global CSS
├── sdk/                      # Python SDK
├── examples/
│   ├── sample_ml_app.py      # Full ML pipeline example
│   └── demo_web_app.html     # Browser demo app
├── scripts/
│   └── demo_seed.py          # Seed demo data
└── docker-compose.yml        # Production deployment
```

---

## Running the Demo

To see ClearPulse in action with sample data:

```bash
# 1. Start backend and frontend (see Quick Start above)

# 2. Seed demo data
source backend/venv/bin/activate
python scripts/demo_seed.py

# 3. Run the full ML pipeline example
python examples/sample_ml_app.py

# 4. Open the demo web app
open http://localhost:8000/demo

# 5. Open the dashboard
open http://localhost:3000
```

---

## Deployment (Production)

For production, use the included Docker Compose with PostgreSQL + TimescaleDB:

```bash
docker-compose up --build
```

This starts:
- PostgreSQL + TimescaleDB (time-series optimized)
- Redis (caching + Celery broker)
- Backend (FastAPI)
- Celery Worker (periodic alert checks)
- Celery Beat (scheduler)
- Frontend (React)

Update `backend/.env` with production secrets before deploying.
