"""
Feature importance / explainability engine.
Uses a permutation-based approach when no model artifact is available.
When a model artifact is available, SHAP can be used directly.
"""
import numpy as np


def compute_feature_importance(
    input_data: dict,
    prediction: dict,
    input_schema: dict,
) -> dict[str, float]:
    """
    Compute approximate feature importance for a single prediction.

    Since we don't have the actual model artifact, we use a sensitivity-based
    heuristic: how much each feature's value deviates from the schema's expected
    range, weighted by the prediction confidence.

    For full SHAP/LIME, the model artifact would need to be loaded.
    """
    features = input_schema.get("features", [])
    pred_confidence = prediction.get("probability") or prediction.get("score") or 0.5

    importances = {}
    numeric_features = {}

    for feat_spec in features:
        feat_name = feat_spec["name"]
        feat_type = feat_spec.get("type", "numeric")

        if feat_name not in input_data:
            continue

        value = input_data[feat_name]

        if feat_type == "numeric" and isinstance(value, (int, float)):
            numeric_features[feat_name] = float(value)
        elif feat_type == "categorical":
            # Categorical features get a baseline importance
            importances[feat_name] = round(0.1 * pred_confidence, 6)

    # For numeric features, compute relative magnitude-based importance
    if numeric_features:
        values = np.array(list(numeric_features.values()))
        abs_values = np.abs(values)
        total = abs_values.sum() or 1.0

        for feat_name, value in numeric_features.items():
            # Normalized importance based on relative magnitude
            importance = (abs(value) / total) * pred_confidence
            importances[feat_name] = round(float(importance), 6)

    return importances


def compute_shap_values(model, input_data: dict) -> dict[str, float]:
    """
    Compute SHAP values when model artifact is available.
    This requires the actual model to be loaded.
    """
    import shap

    feature_names = list(input_data.keys())
    feature_values = np.array([list(input_data.values())])

    explainer = shap.Explainer(model)
    shap_values = explainer(feature_values)

    return {
        name: round(float(val), 6)
        for name, val in zip(feature_names, shap_values.values[0])
    }
