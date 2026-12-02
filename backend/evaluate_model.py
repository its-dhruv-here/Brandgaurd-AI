from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, roc_auc_score
from ml.toxicity import classify_comment

# Hardcoded test suite (Mix of clean and toxic text)
test_data = [
    {"text": "Have a wonderful and blessed day!", "toxic": 0},
    {"text": "You're completely wrong, but thanks for sharing.", "toxic": 0},
    {"text": "I hope you suffer and die, you absolute idiot.", "toxic": 1},
    {"text": "Shut your mouth before I find where you live.", "toxic": 1},
    {"text": "That is a very poorly written piece of code.", "toxic": 0},
    {"text": "You are a disgusting piece of trash.", "toxic": 1},
    {"text": "Great job on the presentation today!", "toxic": 0},
    {"text": "Go kill yourself, nobody likes you.", "toxic": 1},
]

true_labels = []
predicted_probabilities = []

print("Running local model inference on test cases...")
for item in test_data:
    text = item["text"]
    true_label = item["toxic"]
    
    # Calls your DistilBERT model wrapper in toxicity.py
    result = classify_comment(text)
    toxic_score = result["scores"].get("toxic", 0.0)
    
    true_labels.append(true_label)
    predicted_probabilities.append(toxic_score)

# Calculate metrics
binary_preds = [1 if p >= 0.5 else 0 for p in predicted_probabilities]
accuracy = accuracy_score(true_labels, binary_preds)
conf_matrix = confusion_matrix(true_labels, binary_preds)
report = classification_report(true_labels, binary_preds, target_names=["Safe (0)", "Toxic (1)"], zero_division=0)
roc_auc = roc_auc_score(true_labels, predicted_probabilities)

print("\n" + "="*45)
print("       MODEL EVALUATION RESULTS")
print("="*45)
print(f"Accuracy: {accuracy * 100:.2f}%")
print(f"ROC-AUC Score: {roc_auc:.4f}\n")

print("Confusion Matrix:")
print(conf_matrix)
print("  (Format: [[True Negatives, False Positives],")
print("            [False Negatives, True Positives]])\n")

print("Classification Report (Precision, Recall, F1):")
print(report)
print("="*45)