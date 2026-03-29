"""
============================================================
SAMPLE ML APPLICATION — Connected to ClearPulse Monitoring
============================================================

This is a standalone ML app (loan approval predictor) that:
  1. Trains a real scikit-learn model
  2. Registers itself with ClearPulse
  3. Uploads training data as baseline (for drift detection)
  4. Logs every prediction to ClearPulse
  5. Simulates ground truth arriving later
  6. Triggers drift, performance, and fairness analysis

Run:
    cd clearpulse
    source backend/venv/bin/activate
    python examples/sample_ml_app.py

Then open http://localhost:3000 to see monitoring data.
"""

import sys
import os
import time
import random
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split

# Add SDK to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'sdk'))
from clearpulse_sdk import ClearPulseClient


# ─────────────────────────────────────────────────────────
# STEP 1: Train a real ML model (Loan Approval Predictor)
# ─────────────────────────────────────────────────────────
print("=" * 60)
print("STEP 1: Training Loan Approval Model")
print("=" * 60)

np.random.seed(42)
n_samples = 1000

# Generate synthetic training data
data = pd.DataFrame({
    "age": np.random.normal(35, 10, n_samples).clip(18, 70).astype(int),
    "income": np.random.normal(55000, 20000, n_samples).clip(15000, 200000).astype(int),
    "credit_score": np.random.normal(680, 50, n_samples).clip(300, 850).astype(int),
    "debt_ratio": np.random.uniform(0.1, 0.8, n_samples).round(2),
    "employment_years": np.random.exponential(5, n_samples).clip(0, 30).astype(int),
    "loan_amount": np.random.normal(20000, 10000, n_samples).clip(1000, 100000).astype(int),
    "gender": np.random.choice(["male", "female"], n_samples),
})

# Create target: approved if credit_score > 650 and debt_ratio < 0.5 (with noise)
data["approved"] = (
    (data["credit_score"] > 650) &
    (data["debt_ratio"] < 0.5) &
    (data["income"] > 30000)
).astype(int)
# Add noise
noise_idx = np.random.choice(n_samples, size=int(n_samples * 0.1), replace=False)
data.loc[noise_idx, "approved"] = 1 - data.loc[noise_idx, "approved"]

# Encode gender for model
data["gender_encoded"] = (data["gender"] == "male").astype(int)

feature_cols = ["age", "income", "credit_score", "debt_ratio", "employment_years", "loan_amount", "gender_encoded"]
X = data[feature_cols]
y = data["approved"]

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

model = RandomForestClassifier(n_estimators=100, random_state=42)
model.fit(X_train, y_train)

train_accuracy = model.score(X_train, y_train)
test_accuracy = model.score(X_test, y_test)
print(f"  Training accuracy: {train_accuracy:.3f}")
print(f"  Test accuracy:     {test_accuracy:.3f}")
print(f"  Features: {feature_cols}")
print()


# ─────────────────────────────────────────────────────────
# STEP 2: Connect to ClearPulse
# ─────────────────────────────────────────────────────────
print("=" * 60)
print("STEP 2: Connecting to ClearPulse")
print("=" * 60)

CLEARPULSE_URL = os.getenv("CLEARPULSE_URL", "http://localhost:8000")

client = ClearPulseClient(base_url=CLEARPULSE_URL)

# Register/login
try:
    client.register(email="mlapp@company.com", username="ml_service", password="secure123")
    print("  Registered new user: mlapp@company.com")
except Exception:
    pass  # Already registered

client.login(email="mlapp@company.com", password="secure123")
print("  Logged into ClearPulse")
print()


# ─────────────────────────────────────────────────────────
# STEP 3: Register the model in ClearPulse
# ─────────────────────────────────────────────────────────
print("=" * 60)
print("STEP 3: Registering Model in ClearPulse")
print("=" * 60)

registered_model = client.create_model(
    name="loan_approval_model",
    version="2.0.0",
    model_type="classification",
    framework="sklearn",
    description="Random Forest loan approval predictor trained on synthetic data",
    input_schema={
        "features": [
            {"name": "age", "type": "numeric"},
            {"name": "income", "type": "numeric"},
            {"name": "credit_score", "type": "numeric"},
            {"name": "debt_ratio", "type": "numeric"},
            {"name": "employment_years", "type": "numeric"},
            {"name": "loan_amount", "type": "numeric"},
            {"name": "gender", "type": "categorical"},
        ]
    },
    output_schema={"predictions": [{"name": "approved", "type": "numeric"}]},
    target_column="approved",
    protected_attributes=["gender"],  # Track fairness on gender
)

MODEL_ID = registered_model["id"]
print(f"  Model registered with ID: {MODEL_ID}")
print(f"  Name: {registered_model['name']} v{registered_model['version']}")
print()


# ─────────────────────────────────────────────────────────
# STEP 4: Upload training data as baseline (for drift)
# ─────────────────────────────────────────────────────────
print("=" * 60)
print("STEP 4: Uploading Baseline Data for Drift Detection")
print("=" * 60)

# Convert training data to list of dicts (excluding encoded columns and target)
baseline_cols = ["age", "income", "credit_score", "debt_ratio", "employment_years", "loan_amount", "gender"]
baseline_data = data[baseline_cols].head(500).to_dict(orient="records")

result = client.upload_baseline(
    model_id=MODEL_ID,
    name="training_data_v2",
    description="Training dataset used for model v2.0.0",
    data=baseline_data,
)
print(f"  Baseline uploaded: {result['row_count']} rows, {len(result['features'])} features")
print()


# ─────────────────────────────────────────────────────────
# STEP 5: Simulate production predictions
# ─────────────────────────────────────────────────────────
print("=" * 60)
print("STEP 5: Simulating Production Predictions (300 requests)")
print("=" * 60)

def predict_and_log(input_features: dict) -> dict:
    """
    YOUR PREDICTION FUNCTION — wraps model inference + ClearPulse logging.
    This is the key integration point.
    """
    # Prepare features for model
    gender_encoded = 1 if input_features["gender"] == "male" else 0
    X_input = np.array([[
        input_features["age"],
        input_features["income"],
        input_features["credit_score"],
        input_features["debt_ratio"],
        input_features["employment_years"],
        input_features["loan_amount"],
        gender_encoded,
    ]])

    # Run inference
    prediction = int(model.predict(X_input)[0])
    probability = float(model.predict_proba(X_input)[0][1])

    # Log to ClearPulse
    client.log(
        model_id=MODEL_ID,
        inputs=input_features,
        outputs={"class": prediction, "probability": round(probability, 4)},
        segment="production",
    )

    return {"approved": prediction, "confidence": probability}


# Simulate 300 production requests WITH DRIFT
# (income shifted higher, credit scores shifted lower than training data)
for i in range(300):
    # Drifted distribution: higher incomes, lower credit scores
    request = {
        "age": int(np.random.normal(38, 12, 1).clip(18, 70)[0]),          # slight shift
        "income": int(np.random.normal(70000, 25000, 1).clip(15000, 250000)[0]),  # DRIFTED UP
        "credit_score": int(np.random.normal(640, 60, 1).clip(300, 850)[0]),      # DRIFTED DOWN
        "debt_ratio": round(float(np.random.uniform(0.15, 0.85, 1)[0]), 2),      # DRIFTED
        "employment_years": int(np.random.exponential(4, 1).clip(0, 30)[0]),
        "loan_amount": int(np.random.normal(25000, 12000, 1).clip(1000, 120000)[0]),
        "gender": random.choice(["male", "female"]),
    }

    result = predict_and_log(request)

    if (i + 1) % 50 == 0:
        print(f"  Logged {i + 1}/300 predictions...")

print(f"  Done! 300 predictions logged to ClearPulse")
print()


# ─────────────────────────────────────────────────────────
# STEP 6: Simulate ground truth arriving later
# ─────────────────────────────────────────────────────────
print("=" * 60)
print("STEP 6: Sending Ground Truth (Actuals)")
print("=" * 60)

# In reality, actuals come hours/days later (e.g. did the loan default?)
# Here we simulate by updating predictions with random outcomes

# Fetch logged predictions via API to get request_ids
import httpx
headers = {"Authorization": f"Bearer {client.headers.get('Authorization', '').replace('Bearer ', '')}"}

# We'll use the SDK's underlying method to fetch predictions
# and update some with actuals
resp = httpx.get(
    f"{CLEARPULSE_URL}/api/v1/ingest/predictions",
    headers=client.headers,
    timeout=30,
)

# Since we don't have a list endpoint in our simple API, let's use batch actuals
# with known request_ids. The SDK log() generates UUIDs automatically.
# For demo, we'll log NEW predictions with both prediction AND actual:
actuals_logged = 0
for i in range(200):
    gender = random.choice(["male", "female"])
    credit = int(np.random.normal(640, 60, 1).clip(300, 850)[0])
    income = int(np.random.normal(70000, 25000, 1).clip(15000, 250000)[0])
    debt = round(float(np.random.uniform(0.15, 0.85, 1)[0]), 2)

    # Actual outcome (biased: females with high credit get approved more)
    if gender == "female":
        actual = 1 if credit > 630 and debt < 0.55 and income > 35000 else 0
    else:
        actual = 1 if credit > 660 and debt < 0.45 and income > 40000 else 0

    features = {
        "age": int(np.random.normal(38, 12, 1).clip(18, 70)[0]),
        "income": income,
        "credit_score": credit,
        "debt_ratio": debt,
        "employment_years": int(np.random.exponential(4, 1).clip(0, 30)[0]),
        "loan_amount": int(np.random.normal(25000, 12000, 1).clip(1000, 120000)[0]),
        "gender": gender,
    }

    gender_encoded = 1 if gender == "male" else 0
    X_input = np.array([[features["age"], features["income"], credit, debt,
                         features["employment_years"], features["loan_amount"], gender_encoded]])
    pred = int(model.predict(X_input)[0])
    prob = float(model.predict_proba(X_input)[0][1])

    client.log(
        model_id=MODEL_ID,
        inputs=features,
        outputs={"class": pred, "probability": round(prob, 4)},
        actual={"class": actual},  # Ground truth included
        segment="production",
    )
    actuals_logged += 1

print(f"  Logged {actuals_logged} predictions with ground truth")
print()


# ─────────────────────────────────────────────────────────
# STEP 7: Trigger all analyses
# ─────────────────────────────────────────────────────────
print("=" * 60)
print("STEP 7: Running All Analyses")
print("=" * 60)

# Drift Detection
print("\n  [DRIFT DETECTION]")
drift_results = client.compute_drift(model_id=MODEL_ID, window_hours=24)
for d in drift_results:
    status = "DRIFTED" if d["is_drifted"] else "stable"
    icon = "!!" if d["is_drifted"] else "ok"
    print(f"    [{icon}] {d['feature_name']:20s} {d['drift_type']:12s} = {d['drift_score']:.4f} [{status}]")

# Performance Metrics
print("\n  [PERFORMANCE METRICS]")
try:
    perf = client.compute_performance(model_id=MODEL_ID, metrics=["accuracy", "precision", "recall", "f1"])
    for m in perf["metrics"]:
        print(f"    {m['metric_name']:12s} = {m['metric_value']:.4f}")
except Exception as e:
    print(f"    Note: {e}")

# Fairness Analysis
print("\n  [FAIRNESS ANALYSIS — Gender]")
try:
    fairness = client.compute_fairness(model_id=MODEL_ID, protected_attribute="gender")
    for f in fairness:
        status = "FAIR" if f["is_fair"] else "UNFAIR"
        icon = "ok" if f["is_fair"] else "!!"
        print(f"    [{icon}] {f['metric_name']:22s} = {f['metric_value']:.4f} [{status}]")
        for group, rate in f["group_metrics"].items():
            print(f"          {group}: {rate:.4f}")
except Exception as e:
    print(f"    Note: {e}")

# Create alert rules
print("\n  [CREATING ALERT RULES]")
try:
    client.create_alert(
        model_id=MODEL_ID, name="High drift on income",
        metric_type="drift", metric_name="psi_income",
        condition="gt", threshold=0.2,
    )
    client.create_alert(
        model_id=MODEL_ID, name="Low accuracy alert",
        metric_type="performance", metric_name="accuracy",
        condition="lt", threshold=0.7,
    )
    client.create_alert(
        model_id=MODEL_ID, name="Unfair gender disparity",
        metric_type="fairness", metric_name="demographic_parity",
        condition="gt", threshold=0.15,
    )
    print("    Created 3 alert rules (drift, performance, fairness)")
except Exception as e:
    print(f"    Note: {e}")

# Dashboard
print("\n  [DASHBOARD OVERVIEW]")
overview = client.dashboard_overview()
print(f"    Models:           {overview['total_models']}")
print(f"    Predictions 24h:  {overview['predictions_24h']}")
print(f"    Active Alerts:    {overview['unacknowledged_alerts']}")
print(f"    Drift Detections: {len(overview.get('recent_drift', []))}")


print()
print("=" * 60)
print("DONE! Open http://localhost:3000 to see the dashboard")
print("=" * 60)
print()
print("What you'll see:")
print("  - Dashboard:      Stats + drift overview + prediction volume chart")
print("  - Model Registry: loan_approval_model card (click for detail)")
print("  - Drift:          PSI bars showing income/credit_score drifted")
print("  - Performance:    Accuracy, Precision, Recall, F1 gauges")
print("  - Fairness:       Gender disparity analysis with group bars")
print("  - Alerts:         3 configured rules monitoring the model")
