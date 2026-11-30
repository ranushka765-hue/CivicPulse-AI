"""Load the SYNTHETIC CSV into the database (only if the DB is empty)."""
import random

import pandas as pd
from sqlalchemy.orm import Session

from database import utcnow
from ml import sla_predictor
from ml.config import (CATEGORY_TO_DEPARTMENT, DATASET_PATH, N_WARDS,
                       OPEN_STATUSES, CATEGORY_SLA_DAYS)
from models import Complaint, Department, Ward

from datetime import timedelta


def seed_reference_data(db: Session):
    if db.query(Department).count() == 0:
        for cat, name in CATEGORY_TO_DEPARTMENT.items():
            db.add(Department(name=name, primary_category=cat))
    if db.query(Ward).count() == 0:
        for i in range(1, N_WARDS + 1):
            db.add(Ward(name=f"Ward {i}", is_illustrative=True))
    db.commit()


def _short_title(text: str) -> str:
    t = text.strip().split(".")[0]
    return (t[:90] + "...") if len(t) > 90 else t


def seed_complaints_if_empty(db: Session) -> int:
    if db.query(Complaint).count() > 0 or not DATASET_PATH.exists():
        return 0
    df = pd.read_csv(DATASET_PATH)
    is_open = df["status"].isin(OPEN_STATUSES)
    proba = sla_predictor.predict_batch(df)
    rng = random.Random(42)
    now = utcnow()
    objs = []
    for i, r in enumerate(df.itertuples()):
        days = float(r.days_open)
        if r.status in OPEN_STATUSES:
            created = now - timedelta(days=days)
            resolved_at, p = None, float(proba[i])
            risk = sla_predictor.risk_band(p)
        else:
            created = now - timedelta(days=days + rng.uniform(0, 45))
            resolved_at, p, risk = created + timedelta(days=days), None, None
        objs.append(Complaint(
            complaint_id=r.complaint_id, created_at=created, resolved_at=resolved_at,
            title=_short_title(r.description), description=r.description, category=r.category,
            ward=r.ward, location=r.location, department=r.department, priority=r.priority,
            status=r.status, sla_days=CATEGORY_SLA_DAYS[r.category],
            assignment_delay_days=float(r.assignment_delay_days),
            department_backlog=float(r.department_backlog), sla_probability=p, risk_level=risk,
            sla_breach_label=int(r.sla_breach), is_synthetic=True))
    db.add_all(objs)
    db.commit()
    return len(objs)
