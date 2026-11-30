"""Pure (database-free) analysis pipeline - easy to unit test.

Pipeline for one complaint:
 classify -> find similar -> estimate SLA risk -> suggest priority
 -> re-estimate SLA with final priority -> recommend actions.
Everything returned is an explainable *recommendation* for a human reviewer.
"""
import os
from typing import List, Optional

from ml import classifier, duplicate_detector as dd, sla_predictor
from ml.config import CATEGORY_SLA_DAYS, CATEGORY_TO_DEPARTMENT
from services import rules

DISCLAIMER = ("Decision-support output. Model trained on SYNTHETIC data; probabilities are experimental "
              "estimates, not verified predictions. A human must review before any action.")


def duplicate_threshold() -> float:
    try:
        return float(os.getenv("DUPLICATE_THRESHOLD", dd.DEFAULT_THRESHOLD))
    except ValueError:
        return dd.DEFAULT_THRESHOLD


def analyze_core(description: str, ward: str, records: List[dd.Record],
                 dept_backlog: float, dept_assignment_delay: float,
                 category_override: Optional[str] = None, days_open: float = 0.0,
                 priority: Optional[str] = None, status: str = "Pending",
                 exclude_id: Optional[str] = None) -> dict:
    cls = classifier.predict(description)
    category = category_override or cls["category"]
    department = CATEGORY_TO_DEPARTMENT[category]
    sla_days = CATEGORY_SLA_DAYS[category]

    dup = dd.find_similar(description, ward, category, records,
                          threshold=duplicate_threshold(), exclude_id=exclude_id)

    # priority <-> SLA risk are coupled: preliminary risk -> priority -> final risk
    prelim = sla_predictor.predict(category, priority or "Medium", days_open, dept_backlog, dept_assignment_delay)
    pr = rules.suggest_priority(description, category, prelim["probability"], dup["same_ward_count"])
    final_priority = priority or pr["priority"]
    sla = sla_predictor.predict(category, final_priority, days_open, dept_backlog, dept_assignment_delay)

    recs = rules.recommend_actions(category, department, status, final_priority, sla["probability"],
                                   sla["risk_level"], days_open, sla_days, dup["same_ward_count"],
                                   dup["recurring"], dept_backlog)
    return {
        "classification": {**cls, "category": category, "department": department,
                           "ai_category": cls["category"],
                           "overridden_by_citizen": bool(category_override and category_override != cls["category"])},
        "duplicates": {**dup, "threshold": duplicate_threshold(),
                       "note": "Possible related reports only; each citizen complaint is preserved separately."},
        "sla": {**sla, "assumed_inputs": {"days_open": days_open, "department_backlog": dept_backlog,
                                          "assignment_delay_days": dept_assignment_delay}},
        "priority": {"recommended": pr["priority"], "applied": final_priority,
                     "score": pr["score"], "reasons": pr["reasons"]},
        "recommendations": recs,
        "disclaimer": DISCLAIMER,
    }
