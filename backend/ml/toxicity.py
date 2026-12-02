"""
Toxicity / Brand-Safety Classifier.

Two modes, controlled by USE_PRETRAINED below:

1. USE_PRETRAINED = True  (default, works immediately, no training needed)
   Uses "unitary/toxic-bert" — a DistilBERT-family model already fine-tuned
   on the Jigsaw dataset by someone else. Good for getting your demo working
   TODAY.

2. USE_PRETRAINED = False (use this once you've run train/train_toxicity_distilbert.py)
   Loads YOUR OWN fine-tuned model from backend/ml/saved_models/toxicity_distilbert/
   This is what you actually cite on your resume: "fine-tuned DistilBERT on the
   Jigsaw Toxic Comment dataset."

Either way, the six categories match your slide: toxic, severe_toxic, obscene,
threat, insult, identity_hate.
"""

import os
from threading import Lock

USE_PRETRAINED = True

_LOCAL_MODEL_PATH = os.path.join(
    os.path.dirname(__file__), "saved_models", "toxicity_distilbert"
)

_classifier = None
_classifier_lock = Lock()

LABELS = ["toxic", "severe_toxic", "obscene", "threat", "insult", "identity_hate"]

# Different models return labels with slightly different names/casing —
# this keeps the frontend contract stable regardless of which model is loaded.
_LABEL_ALIASES = {
    "toxic": "toxic",
    "severe_toxic": "severe_toxic",
    "obscene": "obscene",
    "threat": "threat",
    "insult": "insult",
    "identity_hate": "identity_hate",
    "identity_attack": "identity_hate",
}


def _load():
    global _classifier
    with _classifier_lock:
        if _classifier is None:
            from transformers import pipeline

            model_path = "unitary/toxic-bert"
            if not USE_PRETRAINED and os.path.exists(_LOCAL_MODEL_PATH):
                model_path = _LOCAL_MODEL_PATH
            _classifier = pipeline(
                "text-classification",
                model=model_path,
                tokenizer=model_path,
            )
    return _classifier


# Comment is auto-flagged for human review if any category exceeds this.
FLAG_THRESHOLD = 0.5


def classify_comment(text: str) -> dict:
    clf = _load()
    raw = clf(text, top_k=None, truncation=True)

    scores = {}
    for item in raw:
        label = _LABEL_ALIASES.get(item["label"].lower(), item["label"].lower())
        scores[label] = round(float(item["score"]), 4)

    # Fill in any missing labels as 0 so the frontend always sees all six
    for label in LABELS:
        scores.setdefault(label, 0.0)

    flagged = any(scores[label] >= FLAG_THRESHOLD for label in LABELS)

    return {
        "text": text,
        "scores": scores,
        "flagged": flagged,
        "status": "pending_review" if flagged else "approved",
    }
