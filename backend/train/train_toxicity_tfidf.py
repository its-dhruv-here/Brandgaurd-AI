"""
BASELINE model — TF-IDF + Logistic Regression on the Jigsaw dataset.

This is your "old" model to compare against DistilBERT (see
train_toxicity_distilbert.py). Fast to train even on a laptop CPU (~2-5 min).

SETUP:
1. Download train.csv from:
   https://www.kaggle.com/datasets/julian3833/jigsaw-toxic-comment-classification-challenge
2. Place it at: backend/train/data/jigsaw_train.csv
3. Run: python train_toxicity_tfidf.py
"""

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.multioutput import MultiOutputClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report
import joblib
import os
import time

LABELS = ["toxic", "severe_toxic", "obscene", "threat", "insult", "identity_hate"]
DATA_PATH = os.path.join(os.path.dirname(__file__), "data", "jigsaw_train.csv")
OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "ml", "saved_models")

os.makedirs(OUT_DIR, exist_ok=True)

print("Loading data...")
df = pd.read_csv(DATA_PATH)

X_train, X_test, y_train, y_test = train_test_split(
    df["comment_text"], df[LABELS], test_size=0.2, random_state=42
)

print("Vectorizing (TF-IDF)...")
vectorizer = TfidfVectorizer(max_features=20000, stop_words="english")
X_train_vec = vectorizer.fit_transform(X_train)
X_test_vec = vectorizer.transform(X_test)

print("Training Logistic Regression (multi-label)...")
start = time.time()
model = MultiOutputClassifier(LogisticRegression(max_iter=1000))
model.fit(X_train_vec, y_train)
train_time = time.time() - start
print(f"Trained in {train_time:.1f}s")

print("\n--- Evaluation ---")
preds = model.predict(X_test_vec)
print(classification_report(y_test, preds, target_names=LABELS))

# Save everything needed for inference later, and metrics for your report/deck.
joblib.dump(model, os.path.join(OUT_DIR, "toxicity_tfidf_model.joblib"))
joblib.dump(vectorizer, os.path.join(OUT_DIR, "toxicity_tfidf_vectorizer.joblib"))

print(f"\nSaved model to {OUT_DIR}")
print(f"IMPORTANT: copy the classification_report numbers above into your")
print(f"comparison table (baseline vs DistilBERT) — that table is your resume evidence.")
