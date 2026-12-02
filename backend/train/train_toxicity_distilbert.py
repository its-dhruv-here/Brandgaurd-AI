"""
UPGRADED model — fine-tune DistilBERT on the Jigsaw dataset.

This is what you actually put on your resume: "fine-tuned DistilBERT for
multi-label toxicity classification." Slower than the TF-IDF baseline —
on a CPU laptop, budget 1-3 hours depending on how much data you use.
That's normal; this is why the SUBSET_SIZE knob below exists.

SETUP: same CSV as train_toxicity_tfidf.py, at backend/train/data/jigsaw_train.csv

TIP: Run train_toxicity_tfidf.py FIRST. Get that working end-to-end,
THEN come back to this one. Don't debug two training pipelines at once.
"""

import os
import pandas as pd
import numpy as np
import torch
from torch.utils.data import Dataset
from transformers import (
    DistilBertTokenizerFast,
    DistilBertForSequenceClassification,
    TrainingArguments,
    Trainer,
)
from sklearn.model_selection import train_test_split
from sklearn.metrics import f1_score, classification_report

LABELS = ["toxic", "severe_toxic", "obscene", "threat", "insult", "identity_hate"]
DATA_PATH = os.path.join(os.path.dirname(__file__), "data", "jigsaw_train.csv")
OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "ml", "saved_models", "toxicity_distilbert")

# On a CPU laptop, the full 159k-row dataset will take a very long time.
# Start with a subset to prove the pipeline works, then scale up overnight if needed.
SUBSET_SIZE = 8000  # raise this later; None = use full dataset

os.makedirs(OUT_DIR, exist_ok=True)

print("Loading data...")
df = pd.read_csv(DATA_PATH)
if SUBSET_SIZE:
    df = df.sample(n=SUBSET_SIZE, random_state=42)

X_train, X_test, y_train, y_test = train_test_split(
    df["comment_text"].tolist(), df[LABELS].values, test_size=0.2, random_state=42
)

tokenizer = DistilBertTokenizerFast.from_pretrained("distilbert-base-uncased")


class ToxicDataset(Dataset):
    def __init__(self, texts, labels):
        self.encodings = tokenizer(texts, truncation=True, padding=True, max_length=128)
        self.labels = labels

    def __len__(self):
        return len(self.labels)

    def __getitem__(self, idx):
        item = {k: torch.tensor(v[idx]) for k, v in self.encodings.items()}
        item["labels"] = torch.tensor(self.labels[idx], dtype=torch.float)
        return item


train_dataset = ToxicDataset(X_train, y_train)
test_dataset = ToxicDataset(X_test, y_test)

model = DistilBertForSequenceClassification.from_pretrained(
    "distilbert-base-uncased",
    num_labels=len(LABELS),
    problem_type="multi_label_classification",
)

training_args = TrainingArguments(
    output_dir=os.path.join(OUT_DIR, "checkpoints"),
    num_train_epochs=2,          # 2-3 is usually enough for fine-tuning; raise if you have time
    per_device_train_batch_size=8,   # lower to 4 if you run out of memory
    per_device_eval_batch_size=8,
    eval_strategy="epoch",
    save_strategy="epoch",
    logging_steps=50,
    load_best_model_at_end=True,
)


def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds = (torch.sigmoid(torch.tensor(logits)) > 0.5).int().numpy()
    return {"f1_micro": f1_score(labels, preds, average="micro", zero_division=0)}


trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=train_dataset,
    eval_dataset=test_dataset,
    compute_metrics=compute_metrics,
)

print("Fine-tuning DistilBERT... this will take a while on CPU, that's expected.")
trainer.train()

print("\n--- Final evaluation ---")
preds_output = trainer.predict(test_dataset)
preds = (torch.sigmoid(torch.tensor(preds_output.predictions)) > 0.5).int().numpy()
print(classification_report(y_test, preds, target_names=LABELS, zero_division=0))

trainer.save_model(OUT_DIR)
tokenizer.save_pretrained(OUT_DIR)
print(f"\nSaved fine-tuned model to {OUT_DIR}")
print("Now set USE_PRETRAINED = False in backend/ml/toxicity.py to use YOUR model.")
print("Copy this classification_report into your comparison table against the TF-IDF baseline.")
