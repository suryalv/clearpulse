"""
Seeds ClearPulse with sample data for a RAG Support Chatbot.
Run: python scripts/demo_seed.py
"""
import random
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'sdk'))
from clearpulse_sdk import ClearPulseClient

BASE_URL = os.getenv("CLEARPULSE_URL", "http://localhost:8000")


def main():
    client = ClearPulseClient(base_url=BASE_URL)

    # Register app
    try:
        client.register(email="admin@clearpulse.ai", username="admin", password="admin123")
    except Exception:
        pass
    client.login(email="admin@clearpulse.ai", password="admin123")
    print("Logged in.")

    # ── Register a RAG Chatbot ─────────────────────
    print("Registering application...")
    app = client.create_model(
        name="Support Chatbot",
        version="3.2",
        model_type="classification",
        framework="RAG Pipeline",
        input_schema={
            "features": [
                {"name": "query", "type": "categorical"},
                {"name": "session_id", "type": "categorical"},
                {"name": "query_length", "type": "numeric"},
                {"name": "topic", "type": "categorical"},
                {"name": "language", "type": "categorical"},
            ]
        },
    )
    app_id = app["id"]
    print(f"Application registered: id={app_id}")

    # ── Upload baseline ────────────────────────────
    print("Uploading baseline data...")
    topics = ["billing", "account", "technical", "shipping", "returns", "general"]
    languages = ["en", "es", "fr", "de"]
    baseline = []
    for _ in range(400):
        q = random.choice([
            "How do I reset my password?",
            "Where is my order?",
            "Can I get a refund?",
            "How to update billing info?",
            "App is not loading",
            "Change my email address",
            "Cancel my subscription",
            "Track my delivery",
            "Payment failed",
            "How to contact support?",
        ])
        baseline.append({
            "query": q,
            "session_id": f"s-{random.randint(1000,9999)}",
            "query_length": len(q),
            "topic": random.choice(topics),
            "language": random.choice(languages),
        })
    client.upload_baseline(model_id=app_id, name="baseline_v3", data=baseline)
    print("Baseline uploaded.")

    # ── Log production requests ────────────────────
    print("Logging 300 requests...")
    queries = [
        ("How do I reset my password?", "account", "Go to Settings > Security > Reset Password.", 0.95),
        ("Where is my order?", "shipping", "Your order #4521 is in transit. Expected delivery: March 31.", 0.91),
        ("Can I get a refund?", "returns", "Refunds are processed within 5-7 business days after we receive the item.", 0.88),
        ("How to update billing info?", "billing", "Go to Account > Billing > Update Payment Method.", 0.93),
        ("App is not loading", "technical", "Please try clearing your cache and restarting the app. If the issue persists, contact support.", 0.72),
        ("Cancel my subscription", "account", "Go to Account > Subscription > Cancel. Your access continues until the billing period ends.", 0.90),
        ("Payment failed", "billing", "Please verify your card details and try again. Contact your bank if the issue continues.", 0.85),
        ("Track my delivery", "shipping", "You can track your package using the tracking link sent to your email.", 0.94),
        ("How to contact support?", "general", "You can reach us via chat, email at help@company.com, or call 1-800-555-0199.", 0.97),
        ("Change my email address", "account", "Go to Account > Profile > Edit Email. You'll need to verify the new address.", 0.92),
        ("Do you ship internationally?", "shipping", "Yes, we ship to 40+ countries. Shipping times vary by region.", 0.89),
        ("How to apply a discount code?", "billing", "Enter your code at checkout in the 'Promo Code' field.", 0.96),
    ]

    for i in range(300):
        q, topic, answer, confidence = random.choice(queries)
        lang = random.choice(languages)
        latency = random.gauss(280, 120)
        latency = max(50, min(2000, latency))

        # Simulate some quality variance
        actual_confidence = confidence + random.gauss(0, 0.08)
        actual_confidence = max(0.3, min(1.0, actual_confidence))

        resolved = 1 if actual_confidence > 0.7 else 0

        client.log(
            model_id=app_id,
            inputs={
                "query": q,
                "session_id": f"s-{random.randint(1000,9999)}",
                "query_length": len(q),
                "topic": topic,
                "language": lang,
            },
            outputs={
                "answer": answer,
                "confidence": round(actual_confidence, 3),
                "sources": random.randint(1, 5),
                "class": resolved,
                "probability": round(actual_confidence, 3),
            },
            actual={"class": resolved, "value": resolved} if random.random() < 0.6 else None,
            segment="production",
        )

        if (i + 1) % 50 == 0:
            print(f"  {i+1}/300 logged...")

    print("Requests logged.")

    # ── Run analyses ───────────────────────────────
    print("\nRunning drift analysis...")
    try:
        drift = client.compute_drift(model_id=app_id, window_hours=24)
        for d in drift:
            status = "CHANGED" if d["is_drifted"] else "stable"
            print(f"  {d['feature_name']:20s} {d['drift_type']:12s} = {d['drift_score']:.4f} [{status}]")
    except Exception as e:
        print(f"  Drift: {e}")

    print("\nRunning performance check...")
    try:
        perf = client.compute_performance(model_id=app_id, metrics=["accuracy", "precision", "recall", "f1"])
        for m in perf["metrics"]:
            print(f"  {m['metric_name']:12s} = {m['metric_value']:.4f}")
    except Exception as e:
        print(f"  {e}")

    print("\nCreating alert rules...")
    try:
        client.create_alert(
            model_id=app_id, name="High latency",
            metric_type="performance", metric_name="accuracy",
            condition="lt", threshold=0.8,
        )
        client.create_alert(
            model_id=app_id, name="Input data changed",
            metric_type="drift", metric_name="psi_query_length",
            condition="gt", threshold=0.2,
        )
        print("  2 alert rules created.")
    except Exception as e:
        print(f"  {e}")

    overview = client.dashboard_overview()
    print(f"\nDashboard: {overview['total_models']} apps, {overview['predictions_24h']} requests (24h)")
    print("\nDone! Open http://localhost:3000")


if __name__ == "__main__":
    main()
