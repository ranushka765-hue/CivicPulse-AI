"""ML + rules tests. Run with:  python -m pytest tests -q   (or python -m tests.test_ml)"""
import pandas as pd

from ml import classifier, duplicate_detector as dd, sla_predictor
from ml.config import CATEGORIES, DATASET_PATH
from services import rules

DEMO = ("Heavy waterlogging near our residential area after continuous rainfall. "
        "The drainage system has been blocked for several days.")


def _records():
    df = pd.read_csv(DATASET_PATH)
    return df, [dd.Record(r.complaint_id, r.description, r.category, r.ward, r.location) for r in df.itertuples()]


def test_dataset_shape():
    df = pd.read_csv(DATASET_PATH)
    assert len(df) >= 500
    assert set(df.category) == set(CATEGORIES)
    for col in ["complaint_id", "description", "category", "department", "ward", "location", "days_open",
                "department_backlog", "assignment_delay_days", "priority", "status", "sla_breach"]:
        assert col in df.columns
    assert (df.data_source == "SYNTHETIC").all()


def test_classifier_demo_complaint():
    out = classifier.predict(DEMO)
    assert out["category"] == "Drainage & Waterlogging"
    assert out["department"] == "Drainage & Storm Water Department"
    assert 0 < out["confidence"] <= 1


def test_classifier_handles_empty_like_text():
    out = classifier.predict("asdf qwer")
    assert out["category"] in CATEGORIES and out["low_confidence"] in (True, False)


def test_duplicate_detection_finds_related_same_ward():
    df, recs = _records()
    # pick a ward/category with several reports
    g = df.groupby(["ward", "category"]).size().sort_values(ascending=False).index[0]
    row = df[(df.ward == g[0]) & (df.category == g[1])].iloc[0]
    res = dd.find_similar(row.description, row.ward, row.category, recs, exclude_id=row.complaint_id)
    assert res["related_count"] >= 1
    assert all(m["similarity"] >= dd.DEFAULT_THRESHOLD for m in res["matches"])
    assert res["matches"][0]["complaint_id"] != row.complaint_id


def test_duplicate_threshold_is_configurable():
    df, recs = _records()
    loose = dd.find_similar(DEMO, "Ward 5", "Drainage & Waterlogging", recs, threshold=0.2)
    strict = dd.find_similar(DEMO, "Ward 5", "Drainage & Waterlogging", recs, threshold=0.9)
    assert loose["related_count"] >= strict["related_count"]


def test_sla_prediction_monotonic_sense():
    low = sla_predictor.predict("Waste Management", "High", 0.5, 8, 0.2)
    high = sla_predictor.predict("Waste Management", "Low", 6.0, 45, 4.0)
    assert 0 <= low["probability"] <= 1 and 0 <= high["probability"] <= 1
    assert high["probability"] > low["probability"]
    assert high["risk_level"] in ("Moderate", "High")
    assert len(high["factors"]) == 4


def test_no_leakage_features():
    assert "status" not in sla_predictor.FEATURES and "sla_breach" not in sla_predictor.FEATURES


def test_rules_demo_scenario():
    p = rules.suggest_priority(DEMO, "Drainage & Waterlogging", 0.7, 4)
    assert p["priority"] == "High" and p["reasons"]
    recs = rules.recommend_actions("Drainage & Waterlogging", "Drainage & Storm Water Department",
                                   "Pending", "High", 0.7, "High", 3.0, 5, 4, True, 35)
    assert any("recurring" in r["action"].lower() for r in recs)
    assert all(r["requires_human_approval"] for r in recs)


def test_resolved_needs_no_action():
    recs = rules.recommend_actions("Water Supply", "X", "Resolved", "Low", 0.1, "Low", 1, 3, 0, False, 5)
    assert recs[0]["urgency"] == "none"


if __name__ == "__main__":
    fns = [v for k, v in dict(globals()).items() if k.startswith("test_")]
    for f in fns:
        f(); print("PASS", f.__name__)
    print(f"{len(fns)} tests passed")
