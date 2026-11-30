"""Database-aware wrapper around analysis_core."""
import statistics
from typing import Optional

from sqlalchemy.orm import Session

from ml import duplicate_detector as dd
from ml.config import CATEGORY_TO_DEPARTMENT, OPEN_STATUSES
from models import Complaint
from services.analysis_core import analyze_core


def department_stats(db: Session, department: str):
    """Workload proxies for a department from currently open complaints.

    New complaints have no assignment delay yet, so we use the department's
    median observed delay (documented assumption). Backlog = median stored
    workload index of its open complaints.
    """
    rows = (db.query(Complaint.department_backlog, Complaint.assignment_delay_days)
            .filter(Complaint.department == department, Complaint.status.in_(OPEN_STATUSES)).all())
    if not rows:
        return 10.0, 1.0
    return (float(statistics.median(r[0] or 0 for r in rows)),
            float(statistics.median(r[1] or 0 for r in rows)))


def analyze_with_db(db: Session, description: str, ward: str, category: Optional[str] = None,
                    days_open: float = 0.0, priority: Optional[str] = None,
                    status: str = "Pending", exclude_id: Optional[str] = None) -> dict:
    # Need the category to pick the right department stats -> classify first (cheap)
    from ml import classifier
    cat = category or classifier.predict(description)["category"]
    records = [dd.Record(c.complaint_id, c.description, c.category, c.ward, c.location)
               for c in db.query(Complaint).filter(Complaint.category == cat).all()]
    backlog, delay = department_stats(db, CATEGORY_TO_DEPARTMENT[cat])
    return analyze_core(description, ward, records, backlog, delay, category_override=category,
                        days_open=days_open, priority=priority, status=status, exclude_id=exclude_id)
