"""
Advanced Analytics API — latency percentiles, prediction distributions,
error rates, traffic patterns, anomaly detection, predictive health.
"""
from datetime import datetime, timedelta, timezone
from collections import Counter

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, case, text
from sqlalchemy.ext.asyncio import AsyncSession
import numpy as np

from app.core.database import get_db
from app.models.prediction import PredictionLog
from app.models.metric import MetricSnapshot
from app.models.ml_model import MLModel

router = APIRouter()


@router.get("/latency/{model_id}")
async def latency_analytics(
    model_id: int,
    hours: int = Query(24),
    db: AsyncSession = Depends(get_db),
):
    """Latency percentiles: p50, p75, p90, p95, p99, max, min, avg."""
    since = datetime.now(timezone.utc) - timedelta(hours=hours)

    result = await db.execute(
        select(PredictionLog.latency_ms).where(
            PredictionLog.model_id == model_id,
            PredictionLog.timestamp >= since,
            PredictionLog.latency_ms.isnot(None),
        )
    )
    latencies = [row[0] for row in result.fetchall()]

    if not latencies:
        return {"model_id": model_id, "window_hours": hours, "count": 0, "percentiles": {}}

    arr = np.array(latencies)
    return {
        "model_id": model_id,
        "window_hours": hours,
        "count": len(latencies),
        "percentiles": {
            "p50": round(float(np.percentile(arr, 50)), 2),
            "p75": round(float(np.percentile(arr, 75)), 2),
            "p90": round(float(np.percentile(arr, 90)), 2),
            "p95": round(float(np.percentile(arr, 95)), 2),
            "p99": round(float(np.percentile(arr, 99)), 2),
            "min": round(float(arr.min()), 2),
            "max": round(float(arr.max()), 2),
            "avg": round(float(arr.mean()), 2),
            "std": round(float(arr.std()), 2),
        },
        "histogram": _histogram(arr, bins=20),
    }


@router.get("/prediction-distribution/{model_id}")
async def prediction_distribution(
    model_id: int,
    hours: int = Query(24),
    db: AsyncSession = Depends(get_db),
):
    """Analyze prediction output distribution — class balance, score distribution."""
    since = datetime.now(timezone.utc) - timedelta(hours=hours)

    result = await db.execute(
        select(PredictionLog.prediction).where(
            PredictionLog.model_id == model_id,
            PredictionLog.timestamp >= since,
        )
    )
    predictions = [row[0] for row in result.fetchall()]

    if not predictions:
        return {"model_id": model_id, "count": 0}

    # Class distribution
    classes = []
    probabilities = []
    for pred in predictions:
        if isinstance(pred, dict):
            cls = pred.get("class") or pred.get("label") or pred.get("value")
            prob = pred.get("probability") or pred.get("score")
            if cls is not None:
                classes.append(str(cls))
            if prob is not None:
                probabilities.append(float(prob))

    class_counts = dict(Counter(classes))
    total = len(classes)
    class_rates = {k: round(v / total, 4) for k, v in class_counts.items()} if total else {}

    prob_stats = {}
    if probabilities:
        arr = np.array(probabilities)
        prob_stats = {
            "mean": round(float(arr.mean()), 4),
            "std": round(float(arr.std()), 4),
            "min": round(float(arr.min()), 4),
            "max": round(float(arr.max()), 4),
            "histogram": _histogram(arr, bins=20),
        }

    return {
        "model_id": model_id,
        "window_hours": hours,
        "total_predictions": len(predictions),
        "class_distribution": class_counts,
        "class_rates": class_rates,
        "probability_stats": prob_stats,
    }


@router.get("/traffic-timeseries/{model_id}")
async def traffic_timeseries(
    model_id: int,
    hours: int = Query(24),
    bucket_minutes: int = Query(60),
    db: AsyncSession = Depends(get_db),
):
    """Prediction volume over time in buckets."""
    since = datetime.now(timezone.utc) - timedelta(hours=hours)

    result = await db.execute(
        select(PredictionLog.timestamp, PredictionLog.latency_ms).where(
            PredictionLog.model_id == model_id,
            PredictionLog.timestamp >= since,
        ).order_by(PredictionLog.timestamp)
    )
    rows = result.fetchall()

    if not rows:
        return {"model_id": model_id, "buckets": []}

    # Bucket into time windows
    buckets = {}
    for ts, latency in rows:
        bucket_key = ts.replace(minute=(ts.minute // bucket_minutes) * bucket_minutes, second=0, microsecond=0)
        if bucket_key not in buckets:
            buckets[bucket_key] = {"count": 0, "latencies": [], "errors": 0}
        buckets[bucket_key]["count"] += 1
        if latency is not None:
            buckets[bucket_key]["latencies"].append(latency)

    timeseries = []
    for ts, data in sorted(buckets.items()):
        entry = {
            "timestamp": ts.isoformat(),
            "count": data["count"],
            "avg_latency": round(np.mean(data["latencies"]), 2) if data["latencies"] else None,
            "p95_latency": round(float(np.percentile(data["latencies"], 95)), 2) if len(data["latencies"]) > 1 else None,
        }
        timeseries.append(entry)

    return {"model_id": model_id, "window_hours": hours, "bucket_minutes": bucket_minutes, "buckets": timeseries}


@router.get("/segment-analysis/{model_id}")
async def segment_analysis(
    model_id: int,
    hours: int = Query(24),
    db: AsyncSession = Depends(get_db),
):
    """Break down metrics by segment."""
    since = datetime.now(timezone.utc) - timedelta(hours=hours)

    result = await db.execute(
        select(PredictionLog.segment, func.count(PredictionLog.id), func.avg(PredictionLog.latency_ms))
        .where(PredictionLog.model_id == model_id, PredictionLog.timestamp >= since)
        .group_by(PredictionLog.segment)
    )
    rows = result.fetchall()

    segments = []
    for seg, count, avg_lat in rows:
        segments.append({
            "segment": seg or "default",
            "count": count,
            "avg_latency_ms": round(float(avg_lat), 2) if avg_lat else None,
        })

    return {"model_id": model_id, "segments": segments}


@router.get("/anomalies/{model_id}")
async def detect_anomalies(
    model_id: int,
    hours: int = Query(24),
    db: AsyncSession = Depends(get_db),
):
    """
    Auto-detect anomalies: latency spikes, traffic drops, prediction distribution shifts.
    Uses simple statistical methods (z-score, IQR).
    """
    since = datetime.now(timezone.utc) - timedelta(hours=hours)
    anomalies = []

    # Get predictions
    result = await db.execute(
        select(PredictionLog).where(
            PredictionLog.model_id == model_id,
            PredictionLog.timestamp >= since,
        ).order_by(PredictionLog.timestamp)
    )
    predictions = result.scalars().all()

    if len(predictions) < 10:
        return {"model_id": model_id, "anomalies": [], "health_score": 100}

    # 1. Latency anomalies (IQR method)
    latencies = [p.latency_ms for p in predictions if p.latency_ms is not None]
    if latencies:
        arr = np.array(latencies)
        q1, q3 = np.percentile(arr, [25, 75])
        iqr = q3 - q1
        upper_bound = q3 + 1.5 * iqr
        outlier_count = int(np.sum(arr > upper_bound))
        if outlier_count > 0:
            anomalies.append({
                "type": "latency_spike",
                "severity": "warning" if outlier_count < len(latencies) * 0.1 else "critical",
                "message": f"{outlier_count} predictions had latency > {upper_bound:.0f}ms (IQR outlier)",
                "value": outlier_count,
                "threshold": round(upper_bound, 2),
            })

    # 2. Traffic anomaly (compare last hour vs average)
    now = datetime.now(timezone.utc)
    one_hour_ago = now - timedelta(hours=1)
    last_hour_count = sum(1 for p in predictions if p.timestamp.replace(tzinfo=timezone.utc) > one_hour_ago)
    avg_hourly = len(predictions) / hours
    if avg_hourly > 0:
        traffic_ratio = last_hour_count / avg_hourly
        if traffic_ratio < 0.3:
            anomalies.append({
                "type": "traffic_drop",
                "severity": "critical",
                "message": f"Traffic dropped to {traffic_ratio:.0%} of average ({last_hour_count} vs {avg_hourly:.0f}/hr)",
                "value": round(traffic_ratio, 3),
                "threshold": 0.3,
            })
        elif traffic_ratio > 3.0:
            anomalies.append({
                "type": "traffic_spike",
                "severity": "warning",
                "message": f"Traffic spike: {traffic_ratio:.1f}x normal ({last_hour_count} vs {avg_hourly:.0f}/hr)",
                "value": round(traffic_ratio, 3),
                "threshold": 3.0,
            })

    # 3. Prediction distribution shift (check if class balance changed)
    total = len(predictions)
    mid = total // 2
    first_half = predictions[:mid]
    second_half = predictions[mid:]

    def class_rate(preds):
        positive = sum(1 for p in preds if p.prediction and (p.prediction.get("class") == 1 or p.prediction.get("class") == "1"))
        return positive / len(preds) if preds else 0

    rate1 = class_rate(first_half)
    rate2 = class_rate(second_half)
    rate_shift = abs(rate2 - rate1)
    if rate_shift > 0.15:
        anomalies.append({
            "type": "prediction_shift",
            "severity": "warning",
            "message": f"Positive prediction rate shifted from {rate1:.1%} to {rate2:.1%} ({rate_shift:.1%} change)",
            "value": round(rate_shift, 4),
            "threshold": 0.15,
        })

    # Health score (100 = perfect, 0 = many anomalies)
    severity_weights = {"critical": 30, "warning": 10}
    penalty = sum(severity_weights.get(a["severity"], 5) for a in anomalies)
    health_score = max(0, 100 - penalty)

    return {
        "model_id": model_id,
        "window_hours": hours,
        "anomalies": anomalies,
        "health_score": health_score,
        "predictions_analyzed": len(predictions),
    }


@router.get("/health-trend/{model_id}")
async def health_trend(
    model_id: int,
    days: int = Query(7),
    db: AsyncSession = Depends(get_db),
):
    """Predictive health — show metric trends over time to forecast degradation."""
    since = datetime.now(timezone.utc) - timedelta(days=days)

    result = await db.execute(
        select(MetricSnapshot).where(
            MetricSnapshot.model_id == model_id,
            MetricSnapshot.computed_at >= since,
        ).order_by(MetricSnapshot.computed_at)
    )
    snapshots = result.scalars().all()

    # Group by metric name
    trends: dict[str, list] = {}
    for s in snapshots:
        key = f"{s.metric_type}/{s.metric_name}"
        if key not in trends:
            trends[key] = []
        trends[key].append({
            "value": s.metric_value,
            "timestamp": s.computed_at.isoformat(),
        })

    # Compute trend direction for each metric
    trend_analysis = []
    for metric_key, points in trends.items():
        if len(points) < 2:
            continue
        values = [p["value"] for p in points]
        first_half_avg = np.mean(values[:len(values)//2])
        second_half_avg = np.mean(values[len(values)//2:])
        change = second_half_avg - first_half_avg
        pct_change = (change / first_half_avg * 100) if first_half_avg != 0 else 0

        trend_analysis.append({
            "metric": metric_key,
            "direction": "improving" if change > 0.01 else "degrading" if change < -0.01 else "stable",
            "change": round(float(change), 6),
            "pct_change": round(float(pct_change), 2),
            "current_value": values[-1],
            "points": points,
        })

    return {
        "model_id": model_id,
        "days": days,
        "trends": trend_analysis,
    }


def _histogram(arr: np.ndarray, bins: int = 20) -> list[dict]:
    hist, edges = np.histogram(arr, bins=bins)
    return [
        {"bin_start": round(float(edges[i]), 4), "bin_end": round(float(edges[i+1]), 4), "count": int(hist[i])}
        for i in range(len(hist))
    ]
