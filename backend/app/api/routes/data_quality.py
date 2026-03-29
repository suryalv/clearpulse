"""
Data Quality Monitoring API — null rates, type mismatches, outliers,
range violations, feature completeness, schema validation.
"""
from datetime import datetime, timedelta, timezone
from collections import defaultdict

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import numpy as np

from app.core.database import get_db
from app.models.prediction import PredictionLog
from app.models.ml_model import MLModel

router = APIRouter()


@router.get("/report/{model_id}")
async def data_quality_report(
    model_id: int,
    hours: int = Query(24),
    db: AsyncSession = Depends(get_db),
):
    """
    Comprehensive data quality report:
    - Missing/null values per feature
    - Type mismatches
    - Outlier detection (IQR method)
    - Range statistics
    - Feature completeness score
    """
    since = datetime.now(timezone.utc) - timedelta(hours=hours)

    # Get model schema
    model_result = await db.execute(select(MLModel).where(MLModel.id == model_id))
    model = model_result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    expected_features = {f["name"]: f.get("type", "unknown") for f in model.input_schema.get("features", [])}

    # Get predictions
    result = await db.execute(
        select(PredictionLog.input_data).where(
            PredictionLog.model_id == model_id,
            PredictionLog.timestamp >= since,
        )
    )
    rows = [row[0] for row in result.fetchall()]

    if not rows:
        return {"model_id": model_id, "total_rows": 0, "features": {}}

    total_rows = len(rows)
    feature_stats: dict[str, dict] = {}

    # Collect values per feature
    feature_values: dict[str, list] = defaultdict(list)
    feature_nulls: dict[str, int] = defaultdict(int)
    feature_type_errors: dict[str, int] = defaultdict(int)
    missing_features: dict[str, int] = defaultdict(int)

    for row in rows:
        # Check for missing features
        for feat_name in expected_features:
            if feat_name not in row:
                missing_features[feat_name] += 1
            elif row[feat_name] is None:
                feature_nulls[feat_name] += 1
            else:
                feature_values[feat_name].append(row[feat_name])
                # Type check
                expected_type = expected_features.get(feat_name, "unknown")
                if expected_type == "numeric" and not isinstance(row[feat_name], (int, float)):
                    feature_type_errors[feat_name] += 1
                elif expected_type == "categorical" and not isinstance(row[feat_name], str):
                    feature_type_errors[feat_name] += 1

        # Check for unexpected features
        for feat_name in row:
            if feat_name not in expected_features:
                if feat_name not in feature_stats:
                    feature_stats[feat_name] = {"unexpected": True}

    # Compute stats per feature
    features_report = {}
    overall_quality = 100.0
    issues = []

    for feat_name, expected_type in expected_features.items():
        vals = feature_values.get(feat_name, [])
        null_count = feature_nulls.get(feat_name, 0)
        missing_count = missing_features.get(feat_name, 0)
        type_error_count = feature_type_errors.get(feat_name, 0)

        completeness = (len(vals) / total_rows * 100) if total_rows > 0 else 0
        null_rate = (null_count / total_rows * 100) if total_rows > 0 else 0
        missing_rate = (missing_count / total_rows * 100) if total_rows > 0 else 0

        feature_report: dict = {
            "expected_type": expected_type,
            "total_values": len(vals),
            "null_count": null_count,
            "null_rate": round(null_rate, 2),
            "missing_count": missing_count,
            "missing_rate": round(missing_rate, 2),
            "type_errors": type_error_count,
            "completeness": round(completeness, 2),
        }

        # Numeric stats
        if expected_type == "numeric" and vals:
            numeric_vals = [v for v in vals if isinstance(v, (int, float))]
            if numeric_vals:
                arr = np.array(numeric_vals)
                q1, q3 = np.percentile(arr, [25, 75])
                iqr = q3 - q1
                lower_bound = q1 - 1.5 * iqr
                upper_bound = q3 + 1.5 * iqr
                outlier_count = int(np.sum((arr < lower_bound) | (arr > upper_bound)))

                feature_report.update({
                    "mean": round(float(arr.mean()), 4),
                    "std": round(float(arr.std()), 4),
                    "min": round(float(arr.min()), 4),
                    "max": round(float(arr.max()), 4),
                    "q1": round(float(q1), 4),
                    "median": round(float(np.median(arr)), 4),
                    "q3": round(float(q3), 4),
                    "outlier_count": outlier_count,
                    "outlier_rate": round(outlier_count / len(numeric_vals) * 100, 2),
                    "outlier_bounds": {"lower": round(float(lower_bound), 4), "upper": round(float(upper_bound), 4)},
                })

                if outlier_count > len(numeric_vals) * 0.05:
                    issues.append({
                        "feature": feat_name,
                        "type": "outliers",
                        "severity": "warning",
                        "message": f"{outlier_count} outliers ({outlier_count/len(numeric_vals)*100:.1f}%)",
                    })

        # Categorical stats
        elif expected_type == "categorical" and vals:
            from collections import Counter
            counts = Counter(str(v) for v in vals)
            feature_report["unique_values"] = len(counts)
            feature_report["value_distribution"] = dict(counts.most_common(20))

        # Quality issues
        if null_rate > 5:
            issues.append({
                "feature": feat_name, "type": "high_null_rate", "severity": "warning",
                "message": f"{null_rate:.1f}% null values",
            })
            overall_quality -= null_rate * 0.5
        if missing_rate > 0:
            issues.append({
                "feature": feat_name, "type": "missing_feature", "severity": "critical",
                "message": f"Feature missing in {missing_rate:.1f}% of predictions",
            })
            overall_quality -= missing_rate
        if type_error_count > 0:
            issues.append({
                "feature": feat_name, "type": "type_mismatch", "severity": "critical",
                "message": f"{type_error_count} type mismatches (expected {expected_type})",
            })
            overall_quality -= type_error_count / total_rows * 100

        features_report[feat_name] = feature_report

    # Unexpected features
    unexpected = [k for k, v in feature_stats.items() if v.get("unexpected")]
    if unexpected:
        issues.append({
            "feature": ", ".join(unexpected),
            "type": "unexpected_feature",
            "severity": "info",
            "message": f"Found {len(unexpected)} features not in schema",
        })

    return {
        "model_id": model_id,
        "window_hours": hours,
        "total_rows": total_rows,
        "quality_score": round(max(0, min(100, overall_quality)), 1),
        "issues": issues,
        "features": features_report,
        "unexpected_features": unexpected,
    }
