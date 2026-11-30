"""Complaint classifier: TF-IDF + Logistic Regression (baseline).

Problem:  text -> one of 5 categories.
Input:    complaint description (free text).
Output:   category + class probabilities (used as confidence).
Validation: stratified 80/20 split + a hand-written "paraphrase stress set"
            that does NOT come from the generator templates.
"""
import json
import re

import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from ml.config import (CATEGORIES, CATEGORY_TO_DEPARTMENT, DATASET_PATH,
                       MODEL_DIR, RANDOM_SEED)

MODEL_PATH = MODEL_DIR / "classifier.joblib"
METRICS_PATH = MODEL_DIR / "classifier_metrics.json"

# Independent test sentences written by hand (not template-derived).
STRESS_SET = [
    ("Our tap has been dry since Sunday morning", "Water Supply"),
    ("Pipe burst outside my house and the supply is gone", "Water Supply"),
    ("Water from the tap looks brown and tastes odd", "Water Supply"),
    ("The street has a big hole that damaged my car tyre", "Road & Potholes"),
    ("Tarmac is broken all along the lane, needs repair", "Road & Potholes"),
    ("Bikes keep skidding on the damaged road surface near the square", "Road & Potholes"),
    ("Rain water is standing in the street and not going away", "Drainage & Waterlogging"),
    ("The nala is choked and dirty water flows onto the road", "Drainage & Waterlogging"),
    ("After rain our lane turns into a pond, gutters are blocked", "Drainage & Waterlogging"),
    ("Lamp on our lane has been off for a week", "Street Lighting"),
    ("It is pitch dark at night since the bulbs stopped working", "Street Lighting"),
    ("Electric pole light blinking and then switching off", "Street Lighting"),
    ("Rubbish heaps near the corner have not been picked up", "Waste Management"),
    ("The sweeper and garbage truck have not come this week", "Waste Management"),
    ("Trash piled up near the market, flies and bad smell", "Waste Management"),
    ("Dustbin near our gate is overflowing with rubbish", "Waste Management"),
    ("Heavy waterlogging near our residential area after continuous rainfall. The drainage system has been blocked for several days.", "Drainage & Waterlogging"),
]


def _build():
    return Pipeline([
        ("tfidf", TfidfVectorizer(lowercase=True, ngram_range=(1, 2), min_df=2,
                                  sublinear_tf=True, stop_words="english")),
        ("clf", LogisticRegression(max_iter=1000, C=5.0, class_weight="balanced",
                                   random_state=RANDOM_SEED)),
    ])


def train():
    df = pd.read_csv(DATASET_PATH)
    X_tr, X_te, y_tr, y_te = train_test_split(
        df["description"], df["category"], test_size=0.2, stratify=df["category"],
        random_state=RANDOM_SEED)
    model = _build().fit(X_tr, y_tr)
    pred = model.predict(X_te)
    report = classification_report(y_te, pred, labels=CATEGORIES, output_dict=True, zero_division=0)
    cm = confusion_matrix(y_te, pred, labels=CATEGORIES).tolist()

    s_text = [t for t, _ in STRESS_SET]
    s_true = [c for _, c in STRESS_SET]
    s_pred = model.predict(s_text)
    stress_acc = accuracy_score(s_true, s_pred)
    stress_errors = [{"text": t, "true": a, "pred": p} for t, a, p in zip(s_text, s_true, s_pred) if a != p]

    metrics = {
        "data_note": "Measured on SYNTHETIC template-generated data; optimistic. Stress set is small (n=%d)." % len(STRESS_SET),
        "n_train": int(len(X_tr)), "n_test": int(len(X_te)),
        "test_accuracy": float(accuracy_score(y_te, pred)),
        "per_class": {c: {k: float(report[c][k]) for k in ("precision", "recall", "f1-score")} for c in CATEGORIES},
        "macro_f1": float(report["macro avg"]["f1-score"]),
        "confusion_matrix_labels": CATEGORIES, "confusion_matrix": cm,
        "stress_set_accuracy": float(stress_acc), "stress_set_errors": stress_errors,
    }
    joblib.dump(model, MODEL_PATH)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2))
    return metrics


_model = None


def load():
    global _model
    if _model is None:
        if not MODEL_PATH.exists():
            train()
        _model = joblib.load(MODEL_PATH)
    return _model


def predict(text: str) -> dict:
    """Return category, department, confidence and the full probability table."""
    model = load()
    proba = model.predict_proba([text])[0]
    classes = list(model.classes_)
    order = np.argsort(proba)[::-1]
    best = classes[order[0]]
    top_terms = explain(text, best)
    return {
        "category": best,
        "department": CATEGORY_TO_DEPARTMENT[best],
        "confidence": float(proba[order[0]]),
        "runner_up": classes[order[1]],
        "runner_up_confidence": float(proba[order[1]]),
        "probabilities": {c: float(p) for c, p in zip(classes, proba)},
        "top_terms": top_terms,
        "low_confidence": bool(proba[order[0]] < 0.5),
    }


def explain(text: str, category: str, k: int = 5):
    """Words in this complaint that pushed the model toward `category` (coef * tfidf)."""
    model = load()
    tfidf, clf = model.named_steps["tfidf"], model.named_steps["clf"]
    vec = tfidf.transform([text])
    idx = list(clf.classes_).index(category)
    contrib = vec.multiply(clf.coef_[idx]).tocoo()
    names = tfidf.get_feature_names_out()
    pairs = sorted(zip(contrib.col, contrib.data), key=lambda x: -x[1])[:k]
    return [names[c] for c, v in pairs if v > 0]


if __name__ == "__main__":
    m = train()
    print(json.dumps({k: v for k, v in m.items() if k != "confusion_matrix"}, indent=2))
