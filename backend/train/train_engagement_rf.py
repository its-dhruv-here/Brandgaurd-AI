"""
Engagement Predictor — Random Forest Regression.

SETUP:
1. Download an Instagram engagement dataset from Kaggle, e.g. search
   "Instagram Engagement Analysis" on kaggle.com/datasets — pick one with
   likes/comments and caption/hashtag columns.
2. Place the CSV at: backend/train/data/instagram_engagement.csv
3. IMPORTANT: open the CSV first and check actual column names —
   Kaggle datasets vary. Update COLUMN NAMES below to match.
4. Run: python train_engagement_rf.py
"""

import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score
import joblib
import os

DATA_PATH = os.path.join(os.path.dirname(__file__), "data", "instagram_engagement.csv")
OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "ml", "saved_models")
os.makedirs(OUT_DIR, exist_ok=True)

# --- EDIT THESE to match your actual downloaded CSV's column names ---
CAPTION_COL = "caption"
LIKES_COL = "likes"
HASHTAGS_COL = "hashtags"
# ------------------------------------------------------------------

print("Loading data...")
df = pd.read_csv(DATA_PATH).dropna(subset=[CAPTION_COL, LIKES_COL])

# Basic feature engineering — expand this once you've explored your real dataset
df["caption_length"] = df[CAPTION_COL].astype(str).apply(len)
df["hashtag_count"] = df[HASHTAGS_COL].astype(str).apply(lambda x: x.count("#")) if HASHTAGS_COL in df else 0
df["has_cta"] = df[CAPTION_COL].astype(str).str.contains(
    "link in bio|shop now|swipe up|comment below", case=False
).astype(int)
df["exclaim_count"] = df[CAPTION_COL].astype(str).apply(lambda x: x.count("!"))

FEATURES = ["caption_length", "hashtag_count", "has_cta", "exclaim_count"]
X = df[FEATURES]
y = df[LIKES_COL]

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

print("Training Random Forest...")
model = RandomForestRegressor(n_estimators=200, max_depth=10, random_state=42)
model.fit(X_train, y_train)

preds = model.predict(X_test)
print(f"MAE: {mean_absolute_error(y_test, preds):.2f}")
print(f"R^2: {r2_score(y_test, preds):.3f}")

joblib.dump(model, os.path.join(OUT_DIR, "engagement_rf.joblib"))
print(f"Saved to {OUT_DIR}/engagement_rf.joblib")
print("Restart the backend server to pick up the new model.")
