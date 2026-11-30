import secrets
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from database import get_db, utcnow
from ml.config import CATEGORIES, CATEGORY_SLA_DAYS, CATEGORY_TO_DEPARTMENT, OPEN_STATUSES, PRIORITIES, STATUSES
from models import Complaint, ComplaintHistory, Escalation, Ward
from schemas import AnalyzeRequest, ComplaintCreate, ComplaintList, ComplaintUpdate
from services.analysis import analyze_with_db

router = APIRouter(prefix="/api", tags=["complaints"])


def days_open_of(c: Complaint) -> float:
    end = c.resolved_at or utcnow()
    return round(max(0.0, (end - c.created_at).total_seconds() / 86400), 1)


def serialize(c: Complaint) -> dict:
    """Public view - intentionally excludes citizen_name."""
    return {
        "complaint_id": c.complaint_id, "created_at": c.created_at, "title": c.title,
        "description": c.description, "category": c.category, "ward": c.ward,
        "location": c.location, "department": c.department, "priority": c.priority,
        "status": c.status, "days_open": days_open_of(c), "sla_days": c.sla_days,
        "sla_probability": c.sla_probability, "risk_level": c.risk_level,
        "is_synthetic": bool(c.is_synthetic),
    }


def _new_id(db: Session) -> str:
    for _ in range(10):
        cid = f"CP-{utcnow():%Y%m%d}-{secrets.token_hex(2).upper()}"
        if not db.query(Complaint.id).filter(Complaint.complaint_id == cid).first():
            return cid
    raise HTTPException(500, "Could not allocate a complaint ID")


def _get_or_404(db: Session, complaint_id: str) -> Complaint:
    c = db.query(Complaint).filter(Complaint.complaint_id == complaint_id).first()
    if not c:
        raise HTTPException(404, f"Complaint {complaint_id} not found")
    return c


def _check_ward(db: Session, ward: str):
    if not db.query(Ward.id).filter(Ward.name == ward).first():
        raise HTTPException(422, f"Unknown ward '{ward}'")


@router.get("/complaints", response_model=ComplaintList)
def list_complaints(
    q: Optional[str] = Query(None, max_length=100), category: Optional[str] = None,
    ward: Optional[str] = None, priority: Optional[str] = None, status: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(Complaint)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(Complaint.title.ilike(like), Complaint.description.ilike(like),
                                 Complaint.complaint_id.ilike(like), Complaint.location.ilike(like)))
    if category:
        query = query.filter(Complaint.category == category)
    if ward:
        query = query.filter(Complaint.ward == ward)
    if priority:
        query = query.filter(Complaint.priority == priority)
    if status:
        query = query.filter(Complaint.status == status)
    total = query.count()
    rows = query.order_by(Complaint.created_at.desc()).offset(offset).limit(limit).all()
    return {"total": total, "limit": limit, "offset": offset, "items": [serialize(c) for c in rows]}


@router.post("/complaints", status_code=201)
def create_complaint(payload: ComplaintCreate, db: Session = Depends(get_db)):
    _check_ward(db, payload.ward)
    now = utcnow()
    created = payload.submission_date.replace(tzinfo=None) if payload.submission_date else now
    if created > now:
        raise HTTPException(422, "submission_date cannot be in the future")
    days = max(0.0, (now - created).total_seconds() / 86400)

    analysis = analyze_with_db(db, payload.description, payload.ward, category=payload.category, days_open=days)
    category = analysis["classification"]["category"]
    c = Complaint(
        complaint_id=_new_id(db), created_at=created, citizen_name=payload.citizen_name,
        title=payload.title, description=payload.description, category=category, ward=payload.ward,
        location=payload.location, department=CATEGORY_TO_DEPARTMENT[category],
        priority=analysis["priority"]["applied"], status="Pending", sla_days=CATEGORY_SLA_DAYS[category],
        assignment_delay_days=analysis["sla"]["assumed_inputs"]["assignment_delay_days"],
        department_backlog=analysis["sla"]["assumed_inputs"]["department_backlog"],
        sla_probability=analysis["sla"]["probability"], risk_level=analysis["sla"]["risk_level"],
        ai_category=analysis["classification"]["ai_category"],
        ai_confidence=analysis["classification"]["confidence"], is_synthetic=False)
    db.add(c)
    db.flush()
    db.add(ComplaintHistory(complaint_pk=c.id, field="created", new_value="Pending", note="Complaint registered"))
    for r in analysis["recommendations"]:
        if r["urgency"] in ("medium", "high"):
            db.add(Escalation(complaint_pk=c.id, action=r["action"], reason=r["why"], urgency=r["urgency"]))
    db.commit()
    db.refresh(c)
    return {"complaint_id": c.complaint_id, "message": "Complaint registered and analysed",
            "complaint": serialize(c), "analysis": analysis}


@router.get("/complaints/{complaint_id}")
def get_complaint(complaint_id: str, db: Session = Depends(get_db)):
    c = _get_or_404(db, complaint_id)
    out = serialize(c)
    out["citizen_name"] = c.citizen_name  # detail view only (staff screen)
    out["assignment_delay_days"] = c.assignment_delay_days
    out["department_backlog"] = c.department_backlog
    out["escalations"] = [{"id": e.id, "action": e.action, "reason": e.reason, "urgency": e.urgency,
                           "state": e.state, "created_at": e.created_at, "decided_at": e.decided_at}
                          for e in c.escalations]
    out["history"] = [{"field": h.field, "old_value": h.old_value, "new_value": h.new_value,
                       "note": h.note, "changed_at": h.changed_at}
                      for h in sorted(c.history, key=lambda h: h.changed_at)]
    out["analysis"] = analyze_with_db(db, c.description, c.ward, category=c.category,
                                      days_open=days_open_of(c), priority=c.priority,
                                      status=c.status, exclude_id=c.complaint_id)
    return out


@router.patch("/complaints/{complaint_id}")
def update_complaint(complaint_id: str, payload: ComplaintUpdate, db: Session = Depends(get_db)):
    c = _get_or_404(db, complaint_id)
    if not any([payload.status, payload.priority, payload.department, payload.escalation_id]):
        raise HTTPException(422, "Nothing to update")

    def log(field, old, new):
        db.add(ComplaintHistory(complaint_pk=c.id, field=field, old_value=str(old), new_value=str(new), note=payload.note))

    if payload.status and payload.status != c.status:
        log("status", c.status, payload.status)
        c.status = payload.status
        c.resolved_at = utcnow() if payload.status == "Resolved" else None
    if payload.priority and payload.priority != c.priority:
        log("priority", c.priority, payload.priority)
        c.priority = payload.priority
    if payload.department and payload.department != c.department:
        log("department", c.department, payload.department)
        c.department = payload.department
    if payload.escalation_id is not None:
        if payload.escalation_decision is None:
            raise HTTPException(422, "escalation_decision is required with escalation_id")
        esc = db.query(Escalation).filter(Escalation.id == payload.escalation_id,
                                          Escalation.complaint_pk == c.id).first()
        if not esc:
            raise HTTPException(404, "Escalation not found for this complaint")
        esc.state, esc.decided_at = payload.escalation_decision, utcnow()
        log("escalation", esc.action, payload.escalation_decision)
        # a human approved an escalation -> reflect it in the status
        if payload.escalation_decision == "Approved" and c.status in ("Pending", "In Progress"):
            log("status", c.status, "Escalated")
            c.status = "Escalated"
    db.commit()
    db.refresh(c)
    return serialize(c)


@router.post("/analyze")
def analyze(payload: AnalyzeRequest, db: Session = Depends(get_db)):
    """Preview AI analysis without saving anything."""
    _check_ward(db, payload.ward)
    return analyze_with_db(db, payload.description, payload.ward, category=payload.category,
                           days_open=payload.days_open)


@router.get("/meta")
def meta():
    """Dropdown values for the frontend."""
    return {"categories": CATEGORIES, "priorities": PRIORITIES, "statuses": STATUSES,
            "departments": list(CATEGORY_TO_DEPARTMENT.values()),
            "sla_days_assumed": CATEGORY_SLA_DAYS}
