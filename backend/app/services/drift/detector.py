"""
Drift detection using PSI (Population Stability Index) and KS Test.
Compares baseline distributions against recent prediction input distributions.
"""
from datetime import datetime

import numpy as np
from scipy import stats

from app.schemas.metric import DriftResult


def _compute_psi(baseline_hist: list, baseline_edges: list, current_values: list) -> float:
    """Compute Population Stability Index between baseline and current distributions."""
    current_hist, _ = np.histogram(current_values, bins=baseline_edges)

    # Normalize to proportions
    baseline_props = np.array(baseline_hist, dtype=float)
    current_props = np.array(current_hist, dtype=float)

    # Avoid division by zero
    baseline_props = np.where(baseline_props == 0, 0.001, baseline_props)
    current_props = np.where(current_props == 0, 0.001, current_props)

    baseline_props = baseline_props / baseline_props.sum()
    current_props = current_props / current_props.sum()

    psi = np.sum((current_props - baseline_props) * np.log(current_props / baseline_props))
    return float(psi)


def _compute_ks_stat(baseline_stats: dict, current_values: list) -> tuple[float, float]:
    """Compute KS statistic comparing current values to baseline normal distribution."""
    mean = baseline_stats["mean"]
    std = baseline_stats["std"]
    if std == 0:
        std = 1e-6

    # KS test against baseline distribution (approximated as normal)
    statistic, p_value = stats.kstest(current_values, "norm", args=(mean, std))
    return float(statistic), float(p_value)


def _compute_chi_squared(baseline_counts: dict, current_values: list) -> tuple[float, float]:
    """Chi-squared test for categorical features."""
    from collections import Counter

    current_counts = Counter(str(v) for v in current_values)
    all_categories = set(baseline_counts.keys()) | set(current_counts.keys())

    baseline_freq = []
    current_freq = []
    for cat in all_categories:
        baseline_freq.append(baseline_counts.get(cat, 0))
        current_freq.append(current_counts.get(cat, 0))

    # Normalize
    total_baseline = sum(baseline_freq) or 1
    total_current = sum(current_freq) or 1
    expected = [b / total_baseline * total_current for b in baseline_freq]
    expected = [max(e, 0.001) for e in expected]  # avoid zero expected

    try:
        statistic, p_value = stats.chisquare(current_freq, f_exp=expected)
        return float(statistic), float(p_value)
    except ValueError:
        return 0.0, 1.0


def compute_drift(
    baseline_stats: dict,
    predictions: list,
    window_start: datetime,
    window_end: datetime,
    model_id: int,
) -> list[DriftResult]:
    """Compute drift for all features in baseline."""
    results = []

    # Extract feature values from predictions
    feature_values: dict[str, list] = {}
    for pred in predictions:
        for feature, value in pred.input_data.items():
            if feature not in feature_values:
                feature_values[feature] = []
            feature_values[feature].append(value)

    for feature_name, stats_info in baseline_stats.items():
        if feature_name not in feature_values:
            continue

        current_vals = feature_values[feature_name]

        if stats_info["type"] == "numeric":
            # PSI
            psi_score = _compute_psi(
                stats_info["histogram"],
                stats_info["bin_edges"],
                current_vals,
            )
            psi_threshold = 0.2
            results.append(DriftResult(
                model_id=model_id,
                feature_name=feature_name,
                drift_type="psi",
                drift_score=round(psi_score, 6),
                is_drifted=psi_score > psi_threshold,
                threshold=psi_threshold,
                window_start=window_start,
                window_end=window_end,
            ))

            # KS test
            ks_stat, ks_pvalue = _compute_ks_stat(stats_info, current_vals)
            ks_threshold = 0.05
            results.append(DriftResult(
                model_id=model_id,
                feature_name=feature_name,
                drift_type="ks_test",
                drift_score=round(ks_stat, 6),
                is_drifted=ks_pvalue < ks_threshold,
                threshold=ks_threshold,
                window_start=window_start,
                window_end=window_end,
            ))

        elif stats_info["type"] == "categorical":
            chi_stat, chi_pvalue = _compute_chi_squared(stats_info["value_counts"], current_vals)
            chi_threshold = 0.05
            results.append(DriftResult(
                model_id=model_id,
                feature_name=feature_name,
                drift_type="chi_squared",
                drift_score=round(chi_stat, 6),
                is_drifted=chi_pvalue < chi_threshold,
                threshold=chi_threshold,
                window_start=window_start,
                window_end=window_end,
            ))

    return results
