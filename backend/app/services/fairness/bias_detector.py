"""
Fairness and bias detection engine.
Computes demographic parity, equalized odds, and disparate impact metrics.
"""
from collections import defaultdict

from app.schemas.metric import FairnessResult


def compute_fairness_metrics(
    predictions: list,
    protected_attribute: str,
    metric_names: list[str],
    model_id: int,
) -> list[FairnessResult]:
    """Compute fairness metrics grouped by a protected attribute."""

    # Group predictions by protected attribute value
    groups: dict[str, dict] = defaultdict(lambda: {"y_true": [], "y_pred": [], "y_prob": []})

    for pred in predictions:
        if not pred.actual:
            continue
        attr_value = pred.input_data.get(protected_attribute)
        if attr_value is None:
            continue
        attr_value = str(attr_value)

        true_val = pred.actual.get("value") or pred.actual.get("class") or pred.actual.get("label")
        pred_val = pred.prediction.get("value") or pred.prediction.get("class") or pred.prediction.get("label")
        prob_val = pred.prediction.get("probability") or pred.prediction.get("score")

        if true_val is not None and pred_val is not None:
            groups[attr_value]["y_true"].append(true_val)
            groups[attr_value]["y_pred"].append(pred_val)
            if prob_val is not None:
                groups[attr_value]["y_prob"].append(prob_val)

    if len(groups) < 2:
        return []

    results = []

    for metric_name in metric_names:
        if metric_name == "demographic_parity":
            result = _demographic_parity(groups, protected_attribute, model_id)
            if result:
                results.append(result)
        elif metric_name == "equalized_odds":
            result = _equalized_odds(groups, protected_attribute, model_id)
            if result:
                results.append(result)
        elif metric_name == "disparate_impact":
            result = _disparate_impact(groups, protected_attribute, model_id)
            if result:
                results.append(result)

    return results


def _positive_rate(y_pred: list) -> float:
    """Fraction of positive predictions."""
    if not y_pred:
        return 0.0
    positives = sum(1 for y in y_pred if y == 1 or y == "1" or y is True)
    return positives / len(y_pred)


def _true_positive_rate(y_true: list, y_pred: list) -> float:
    """TPR = TP / (TP + FN)."""
    tp = sum(1 for t, p in zip(y_true, y_pred) if (t == 1 or t == "1") and (p == 1 or p == "1"))
    fn = sum(1 for t, p in zip(y_true, y_pred) if (t == 1 or t == "1") and (p == 0 or p == "0"))
    return tp / (tp + fn) if (tp + fn) > 0 else 0.0


def _demographic_parity(groups: dict, protected_attribute: str, model_id: int) -> FairnessResult | None:
    """Demographic parity: positive prediction rates should be equal across groups."""
    group_rates = {}
    for group_name, data in groups.items():
        group_rates[group_name] = round(_positive_rate(data["y_pred"]), 6)

    rates = list(group_rates.values())
    if not rates:
        return None

    disparity = max(rates) - min(rates)
    threshold = 0.1

    return FairnessResult(
        model_id=model_id,
        protected_attribute=protected_attribute,
        metric_name="demographic_parity",
        metric_value=round(disparity, 6),
        group_metrics=group_rates,
        is_fair=disparity <= threshold,
        threshold=threshold,
    )


def _equalized_odds(groups: dict, protected_attribute: str, model_id: int) -> FairnessResult | None:
    """Equalized odds: TPR should be equal across groups."""
    group_tpr = {}
    for group_name, data in groups.items():
        group_tpr[group_name] = round(_true_positive_rate(data["y_true"], data["y_pred"]), 6)

    tprs = list(group_tpr.values())
    if not tprs:
        return None

    disparity = max(tprs) - min(tprs)
    threshold = 0.1

    return FairnessResult(
        model_id=model_id,
        protected_attribute=protected_attribute,
        metric_name="equalized_odds",
        metric_value=round(disparity, 6),
        group_metrics=group_tpr,
        is_fair=disparity <= threshold,
        threshold=threshold,
    )


def _disparate_impact(groups: dict, protected_attribute: str, model_id: int) -> FairnessResult | None:
    """Disparate impact ratio: min(rate) / max(rate). Should be >= 0.8 (four-fifths rule)."""
    group_rates = {}
    for group_name, data in groups.items():
        group_rates[group_name] = round(_positive_rate(data["y_pred"]), 6)

    rates = list(group_rates.values())
    max_rate = max(rates) if rates else 0
    min_rate = min(rates) if rates else 0

    ratio = (min_rate / max_rate) if max_rate > 0 else 0.0
    threshold = 0.8

    return FairnessResult(
        model_id=model_id,
        protected_attribute=protected_attribute,
        metric_name="disparate_impact",
        metric_value=round(ratio, 6),
        group_metrics=group_rates,
        is_fair=ratio >= threshold,
        threshold=threshold,
    )
