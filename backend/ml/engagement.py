"""Review a draft and estimate likes when a trained model is available."""

import os
import re

import joblib
import numpy as np

from ml.caption_copy import suggest_question

_MODEL_PATH = os.path.join(os.path.dirname(__file__), "saved_models", "engagement_rf.joblib")
_COMMON_WORDS = frozenset(
    "and are can does for from has have her his its looks next one out photo picture "
    "some that the their there these they this those through was were what when where "
    "which who will with would you your".split()
)

_model = None


def _load():
    global _model
    if _model is None and os.path.exists(_MODEL_PATH):
        _model = joblib.load(_MODEL_PATH)
    return _model


def _draft_feedback(
    caption: str, hashtag_count: int, has_call_to_action: bool, image_description: str,
) -> list[dict[str, str]]:
    feedback = []
    if image_description:
        description = " ".join(image_description.split()).rstrip(". ")
        words = set(re.findall(r"[^\W\d_]+", caption.casefold()))
        details = list(dict.fromkeys(re.findall(r"[^\W\d_]+", description.casefold())))
        shared = [
            word for word in details if len(word) > 2 and word in words and word not in _COMMON_WORDS
        ][:3]
        if shared:
            link = "Your draft mentions " + ", ".join(f"“{word}”" for word in shared) + "."
        else:
            link = "Try mentioning a visible detail in your opening line."
        feedback.append({"label": "Photo detail", "detail": f"BLIP sees “{description}”. {link}"})

    if has_call_to_action:
        prompt = "Your draft gives readers a question or a clear next step."
    elif image_description:
        prompt = f"Try ending with “{suggest_question(image_description)}”"
    else:
        prompt = "Give readers one easy question to answer or a clear next step."
    feedback.append({"label": "Call to action", "detail": prompt})

    if len(caption) < 40:
        feedback.append({
            "label": "Caption length",
            "detail": "Add a concrete detail to give readers more context.",
        })
    elif len(caption) > 250:
        feedback.append({
            "label": "Caption length",
            "detail": "Put your main point in the first sentence so readers see it early.",
        })
    if hashtag_count > 5:
        feedback.append({
            "label": "Hashtags",
            "detail": f"You used {hashtag_count} hashtags. Keep the ones most relevant to this post.",
        })
    if caption.count("!") > 2:
        feedback.append({
            "label": "Punctuation",
            "detail": "Save the exclamation marks for the line you want to emphasize.",
        })
    return feedback


def predict_engagement(
    caption: str, hashtag_count: int, has_call_to_action: bool, *, image_description: str = "",
) -> dict:
    model = _load()
    caption_length = len(caption)
    exclamation_count = caption.count("!")
    feedback = _draft_feedback(caption, hashtag_count, has_call_to_action, image_description)

    if model is None:
        checks = (
            40 <= caption_length <= 250,
            hashtag_count <= 5,
            has_call_to_action,
            exclamation_count <= 2,
        )
        return {
            "predicted_engagement_score": None,
            "caption_checklist_score": sum(checks),
            "caption_feedback": feedback,
            "note": "Train a model with backend/train/train_engagement_rf.py to estimate likes.",
        }

    features = np.array([[
        caption_length,
        hashtag_count,
        int(has_call_to_action),
        exclamation_count,
    ]])
    prediction = model.predict(features)[0]
    return {"predicted_engagement_score": round(float(prediction), 2), "caption_feedback": feedback}
