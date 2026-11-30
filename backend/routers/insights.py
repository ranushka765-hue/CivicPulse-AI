from datetime import timedelta
from typing import List

import pandas as pd
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db, utcnow
from ml.config import CATEGORIES, OPEN_STATUSES
from models import Complaint, Ward
from routers.complaints import serialize

router = APIRouter(prefix="/api", tags=["insights"])

COLS = ["complaint_id", "created_at", "resolved_at", "category", "ward", "location", "department",
        "priority", "status", "sla_days", "sla_probability", "risk_level", "days_open", "is_synthetic"]


def load_df(db: Session) -> pd.DataFrame:
    now = utcnow()
    rows = []
    for c in db.query(Complaint).all():
        end = c.resolved_at or now
        rows.append({
            "complaint_id": c.complaint_id, "created_at": c.created_at, "resolved_at": c.resolved_at,
            "category": c.category, "ward": c.ward, "location": c.location, "department": c.department,
            "priority": c.priority, "status": c.status, "sla_days": c.sla_days,
            "sla_probability": c.sla_probability, "risk_level": c.risk_level,
            "days_open": max(0.0, (end - c.created_at).total_seconds() / 86400),
            "is_synthetic": bool(c.is_synthetic)})
    df = pd.DataFrame(rows, columns=COLS)
    df["created_at"] = pd.to_datetime(df["created_at"])
    df["resolved_at"] = pd.to_datetime(df["resolved_at"])
    return df


def _counts(series) -> List[dict]:
    return [{"name": str(k), "value": int(v)} for k, v in series.value_counts().items()]


def _at_risk(df: pd.DataFrame) -> pd.Series:
    """Open and (model says High risk OR already past the assumed SLA)."""
    open_ = df["status"].isin(OPEN_STATUSES)
    return open_ & ((df["risk_level"] == "High") | (df["days_open"] > df["sla_days"]))


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db)):
    df = load_df(db)
    open_df = df[df["status"].isin(OPEN_STATUSES)]
    recent = db.query(Complaint).order_by(Complaint.created_at.desc()).limit(8).all()
    return {
        "totals": {
            "total": int(len(df)),
            "pending": int((df["status"] == "Pending").sum()),
            "in_progress": int((df["status"] == "In Progress").sum()),
            "escalated": int((df["status"] == "Escalated").sum()),
            "resolved": int((df["status"] == "Resolved").sum()),
            "high_priority_open": int((open_df["priority"] == "High").sum()),
            "potential_sla_breaches": int(_at_risk(df).sum()),
        },
        "by_category": _counts(df["category"]),
        "by_ward": _counts(df["ward"])[:10],
        "department_workload": _counts(open_df["department"]),
        "recent_activity": [serialize(c) for c in recent],
        "data_notice": {"synthetic_share": round(float(df["is_synthetic"].mean()), 3) if len(df) else 0.0,
                        "text": "Most records are SYNTHETIC demonstration data, not real complaints."},
    }


@router.get("/analytics")
def analytics(db: Session = Depends(get_db)):
    df = load_df(db)
    now = utcnow()
    # 1. trend, last 30 days
    trend = []
    for i in range(29, -1, -1):
        d = (now - timedelta(days=i)).date()
        created = df["created_at"].dt.date == d if len(df) else pd.Series(dtype=bool)
        resolved = df["resolved_at"].dt.date == d if len(df) else pd.Series(dtype=bool)
        trend.append({"date": d.isoformat(), "registered": int(created.sum()), "resolved": int(resolved.sum())})
    # 2. department performance
    perf = []
    for dep, g in df.groupby("department"):
        res = g[g["status"] == "Resolved"]
        op = g[g["status"].isin(OPEN_STATUSES)]
        perf.append({"department": dep, "total": int(len(g)), "open": int(len(op)), "resolved": int(len(res)),
                     "avg_resolution_days": round(float(res["days_open"].mean()), 1) if len(res) else None,
                     "overdue_open": int((op["days_open"] > op["sla_days"]).sum())})
    # 3. SLA risk distribution (open only)
    open_df = df[df["status"].isin(OPEN_STATUSES)]
    risk = _counts(open_df["risk_level"].fillna("Unscored"))
    # 4. resolution pattern
    res = df[df["status"] == "Resolved"]["days_open"]
    buckets = [("0-2 days", 0, 2), ("2-5 days", 2, 5), ("5-10 days", 5, 10), ("10+ days", 10, 10_000)]
    resolution = [{"name": n, "value": int(((res >= lo) & (res < hi)).sum())} for n, lo, hi in buckets]
    # 5. category comparison
    cats = []
    for cat in CATEGORIES:
        g = df[df["category"] == cat]
        op = g[g["status"].isin(OPEN_STATUSES)]
        cats.append({"category": cat, "total": int(len(g)), "open": int(len(op)),
                     "high_priority_open": int((op["priority"] == "High").sum()),
                     "avg_days_open": round(float(op["days_open"].mean()), 1) if len(op) else None})
    return {"trend_30d": trend, "department_performance": perf, "sla_risk_distribution": risk,
            "resolution_pattern": resolution, "category_comparison": cats,
            "note": "Illustrative analytics over mostly SYNTHETIC data."}


@router.get("/wards")
def wards(db: Session = Depends(get_db)):
    df = load_df(db)
    open_df = df[df["status"].isin(OPEN_STATUSES)].copy()
    open_df["p"] = open_df["sla_probability"].fillna(0.0)
    out = []
    for w in db.query(Ward).order_by(Ward.id).all():
        g = df[df["ward"] == w.name]
        op = open_df[open_df["ward"] == w.name]
        out.append({
            "ward": w.name, "total": int(len(g)), "open": int(len(op)),
            "by_category": {k: int(v) for k, v in g["category"].value_counts().items()},
            "high_risk_open": int((op["risk_level"] == "High").sum()),
            "overdue_open": int((op["days_open"] > op["sla_days"]).sum()),
            "risk_raw": float(op["p"].sum()),
            "grid": {"row": (w.id - 1) // 5, "col": (w.id - 1) % 5},
        })
    max_raw = max([w["risk_raw"] for w in out] + [1e-9])
    for w in out:  # illustrative index 0-100 = summed open-complaint risk, scaled to the worst ward
        w["risk_index"] = round(100 * w.pop("risk_raw") / max_raw)
    # recurring clusters: same ward + category + location, 3+ open reports
    clusters = []
    for (ward, cat, loc), g in open_df.groupby(["ward", "category", "location"]):
        if len(g) >= 3:
            clusters.append({"ward": ward, "category": cat, "location": loc, "open_reports": int(len(g)),
                             "high_priority": int((g["priority"] == "High").sum())})
    clusters.sort(key=lambda c: -c["open_reports"])
    return {"wards": out, "recurring_clusters": clusters[:15],
            "note": "ILLUSTRATIVE wards and layout; not real municipal boundaries. "
                    "Risk index = summed experimental SLA risk of open complaints, scaled 0-100."}
