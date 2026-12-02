"""
Engagement Predictor — Random Forest Regression.

This one CANNOT work out of the box like caption/toxicity, because there's
no public pretrained "predict Instagram engagement" model to borrow.
You must train it yourself — see backend/train/train_engagement_rf.py.

Until you've trained it, this module returns a clearly-labeled placeholder
so the rest of the app (frontend, other endpoints) still works while you
build this piece.
"""

import os
import joblib
import numpy as np

_MODEL_PATH = os.path.join(os.path.dirname(__file__), "saved_models", "engagement_rf.joblib")

_model = None


def _load():
    global _model
    if _model is None and os.path.exists(_MODEL_PATH):
        _model = joblib.load(_MODEL_PATH)
    return _model


def predict_engagement(caption: str, hashtag_count: int, has_call_to_action: bool) -> dict:
    model = _load()

    # Toy feature engineering — expand this once you look at your real dataset's columns
    features = np.array([[
        len(caption),
        hashtag_count,
        int(has_call_to_action),
        caption.count("!"),
    ]])

    if model is None:
        return {
            "predicted_engagement_score": None,
            "note": "Model not trained yet. Run backend/train/train_engagement_rf.py first.",
        }

    prediction = model.predict(features)[0]
    return {"predicted_engagement_score": round(float(prediction), 2)}
