"""
Performance metric computation for classification and regression models.
"""
import numpy as np
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, mean_squared_error, mean_absolute_error, r2_score,
    log_loss,
)


def compute_performance_metrics(predictions: list, metric_names: list[str]) -> dict[str, float]:
    """
    Compute performance metrics from prediction logs that have actuals.
    Supports both classification and regression metrics.
    """
    y_true = []
    y_pred = []
    y_prob = []

    for pred in predictions:
        actual = pred.actual
        if not actual:
            continue
        prediction = pred.prediction

        # Extract values - support various formats
        true_val = actual.get("value") or actual.get("class") or actual.get("label")
        pred_val = prediction.get("value") or prediction.get("class") or prediction.get("label")
        prob_val = prediction.get("probability") or prediction.get("score")

        if true_val is not None and pred_val is not None:
            y_true.append(true_val)
            y_pred.append(pred_val)
            if prob_val is not None:
                y_prob.append(prob_val)

    if not y_true:
        return {}

    y_true = np.array(y_true)
    y_pred = np.array(y_pred)

    results = {}
    metric_funcs = {
        # Classification
        "accuracy": lambda: accuracy_score(y_true, y_pred),
        "precision": lambda: precision_score(y_true, y_pred, average="weighted", zero_division=0),
        "recall": lambda: recall_score(y_true, y_pred, average="weighted", zero_division=0),
        "f1": lambda: f1_score(y_true, y_pred, average="weighted", zero_division=0),
        "auc": lambda: roc_auc_score(y_true, np.array(y_prob)) if y_prob else None,
        "log_loss": lambda: log_loss(y_true, np.array(y_prob)) if y_prob else None,
        # Regression
        "mse": lambda: mean_squared_error(y_true.astype(float), y_pred.astype(float)),
        "rmse": lambda: float(np.sqrt(mean_squared_error(y_true.astype(float), y_pred.astype(float)))),
        "mae": lambda: mean_absolute_error(y_true.astype(float), y_pred.astype(float)),
        "r2": lambda: r2_score(y_true.astype(float), y_pred.astype(float)),
    }

    for name in metric_names:
        if name in metric_funcs:
            try:
                value = metric_funcs[name]()
                if value is not None:
                    results[name] = round(float(value), 6)
            except Exception:
                pass

    return results
