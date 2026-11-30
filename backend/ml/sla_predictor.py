"""SLA breach predictor: Random Forest (baseline).

Problem:  for a still-OPEN complaint, estimate P(final resolution exceeds SLA).
Features (all known at prediction time - no leakage):
          category, priority, days_open (age so far), department_backlog,
          assignment_delay_days.
Excluded: status/resolution time (outcome-related). Resolved complaints are
          excluded from training because their days_open equals the outcome.
Validation: stratified 80/20 split + 5-fold CV ROC-AUC on the training part.
Imbalance: class_weight='balanced_subsample'; threshold-based metrics are
           reported for the 0.5 cut-off; risk bands are Low <0.35, Moderate
           0.35-0.65, High >=0.65 (heuristic, adjustable).
IMPORTANT: labels come from a synthetic generator. Scores here show the model
can recover the generator's assumed rules, not real municipal performance.
"""
import json

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (classification_report, confusion_matrix,
                             precision_recall_fscore_support, roc_auc_score)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split

from ml.config import (CATEGORIES, CATEGORY_SLA_DAYS, DATASET_PATH, MODEL_DIR,
                       OPEN_STATUSES, PRIORITIES, RANDOM_SEED)

MODEL_PATH = MODEL_DIR / "sla_model.joblib"
METRICS_PATH = MODEL_DIR / "sla_metrics.json"
NUM = ["days_open", "department_backlog", "assignment_delay_days"]
FEATURES = NUM + ["priority_num", "sla_days"] + [f"cat_{c}" for c in CATEGORIES]
LOW_T, HIGH_T = 0.35, 0.65
PRIORITY_NUM = {p: i for i, p in enumerate(PRIORITIES)}

FRIENDLY = {
    "days_open": "Days already open",
    "department_backlog": "Department backlog",
    "assignment_delay_days": "Delay before assignment",
    "priority_num": "Priority level",
    "sla_days": "Category SLA length",
}


def make_features(df: pd.DataFrame) -> pd.DataFrame:
    out = pd.DataFrame(index=df.index)
    for c in NUM:
        out[c] = df[c].astype(float)
    out["priority_num"] = df["priority"].map(PRIORITY_NUM).astype(float)
    out["sla_days"] = df["category"].map(CATEGORY_SLA_DAYS).astype(float)
    for c in CATEGORIES:
        out[f"cat_{c}"] = (df["category"] == c).astype(float)
    return out[FEATURES]


def risk_band(p: float) -> str:
    return "High" if p >= HIGH_T else ("Moderate" if p >= LOW_T else "Low")


def train():
    df = pd.read_csv(DATASET_PATH)
    df = df[df["status"].isin(OPEN_STATUSES)].reset_index(drop=True)
    X, y = make_features(df), df["sla_breach"].astype(int)
    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, stratify=y, random_state=RANDOM_SEED)
    rf = RandomForestClassifier(n_estimators=300, max_depth=8, min_samples_leaf=5,
                                class_weight="balanced_subsample", random_state=RANDOM_SEED, n_jobs=-1)
    cv = cross_val_score(rf, X_tr, y_tr, cv=StratifiedKFold(5, shuffle=True, random_state=RANDOM_SEED), scoring="roc_auc")
    rf.fit(X_tr, y_tr)
    proba = rf.predict_proba(X_te)[:, 1]
    pred = (proba >= 0.5).astype(int)
    p, r, f1, _ = precision_recall_fscore_support(y_te, pred, average="binary", zero_division=0)
    # simple baseline: always predict the majority class / rule "days_open > sla_days"
    rule_pred = (X_te["days_open"] > X_te["sla_days"]).astype(int)
    rp, rr, rf1, _ = precision_recall_fscore_support(y_te, rule_pred, average="binary", zero_division=0)
    metrics = {
        "data_note": "Labels come from a SYNTHETIC generator; not evidence of real-world performance.",
        "n_train": int(len(X_tr)), "n_test": int(len(X_te)),
        "positive_rate_train": float(y_tr.mean()), "positive_rate_test": float(y_te.mean()),
        "roc_auc_test": float(roc_auc_score(y_te, proba)),
        "cv_roc_auc_mean": float(cv.mean()), "cv_roc_auc_std": float(cv.std()),
        "precision": float(p), "recall": float(r), "f1": float(f1),
        "confusion_matrix [[TN,FP],[FN,TP]]": confusion_matrix(y_te, pred).tolist(),
        "baseline_rule_days_open_gt_sla": {"precision": float(rp), "recall": float(rr), "f1": float(rf1)},
        "feature_importance": {f: round(float(i), 4) for f, i in sorted(zip(FEATURES, rf.feature_importances_), key=lambda x: -x[1])},
        "risk_bands": {"low_below": LOW_T, "high_from": HIGH_T},
    }
    ref = {"median": X_tr[NUM + ["priority_num", "sla_days"]].median().to_dict()}
    joblib.dump({"model": rf, "reference": ref}, MODEL_PATH)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2))
    return metrics


_bundle = None


def load():
    global _bundle
    if _bundle is None:
        if not MODEL_PATH.exists():
            train()
        _bundle = joblib.load(MODEL_PATH)
    return _bundle


def predict(category: str, priority: str, days_open: float, department_backlog: float,
            assignment_delay_days: float) -> dict:
    """Probability + band + local explanation by occlusion.

    Explanation: for each input factor we replace it with the training median
    and measure how much the probability drops. A positive 'impact' means this
    factor pushed the risk UP relative to a typical complaint.
    """
    b = load()
    rf, ref = b["model"], b["reference"]["median"]
    row = pd.DataFrame([{
        "category": category, "priority": priority, "days_open": days_open,
        "department_backlog": department_backlog, "assignment_delay_days": assignment_delay_days}])
    base = float(rf.predict_proba(make_features(row))[0, 1])

    factors = []
    for name, col in [("days_open", "days_open"), ("department_backlog", "department_backlog"),
                      ("assignment_delay_days", "assignment_delay_days")]:
        alt = row.copy()
        alt[col] = ref[name]
        impact = base - float(rf.predict_proba(make_features(alt))[0, 1])
        factors.append({"factor": FRIENDLY[name], "value": float(row[col].iloc[0]),
                        "typical": round(float(ref[name]), 1), "impact": round(impact, 3)})
    alt = row.copy()
    alt["priority"] = PRIORITIES[int(round(ref["priority_num"]))]
    factors.append({"factor": FRIENDLY["priority_num"], "value": priority,
                    "typical": alt["priority"].iloc[0],
                    "impact": round(base - float(rf.predict_proba(make_features(alt))[0, 1]), 3)})
    factors.sort(key=lambda f: -abs(f["impact"]))
    return {
        "probability": round(base, 3), "risk_level": risk_band(base),
        "sla_days": CATEGORY_SLA_DAYS[category], "factors": factors,
        "disclaimer": "Experimental estimate from a model trained on synthetic data; decision support only.",
    }



def predict_batch(df: pd.DataFrame) -> np.ndarray:
    """Vectorised probabilities for many complaints (used when seeding the DB)."""
    return load()["model"].predict_proba(make_features(df))[:, 1]


if __name__ == "__main__":
    print(json.dumps(train(), indent=2))
