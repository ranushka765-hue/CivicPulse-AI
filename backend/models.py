from sqlalchemy import (Boolean, Column, DateTime, Float, ForeignKey, Integer,
                        String, Text)
from sqlalchemy.orm import relationship

from database import Base, utcnow


class Department(Base):
    __tablename__ = "departments"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), unique=True, nullable=False)
    primary_category = Column(String(60), nullable=False)


class Ward(Base):
    __tablename__ = "wards"
    id = Column(Integer, primary_key=True)
    name = Column(String(40), unique=True, nullable=False)
    is_illustrative = Column(Boolean, default=True)  # not real ward boundaries


class Complaint(Base):
    __tablename__ = "complaints"
    id = Column(Integer, primary_key=True)
    complaint_id = Column(String(32), unique=True, index=True, nullable=False)
    created_at = Column(DateTime, default=utcnow, index=True, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)
    resolved_at = Column(DateTime, nullable=True)

    citizen_name = Column(String(80), nullable=True)      # private: never in lists
    title = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(60), index=True, nullable=False)
    ward = Column(String(40), index=True, nullable=False)
    location = Column(String(200), nullable=False)
    department = Column(String(120), index=True, nullable=False)
    priority = Column(String(10), index=True, nullable=False, default="Medium")
    status = Column(String(20), index=True, nullable=False, default="Pending")

    # SLA-related
    sla_days = Column(Integer, nullable=False)
    assignment_delay_days = Column(Float, default=0.0)
    department_backlog = Column(Float, default=0.0)
    sla_probability = Column(Float, nullable=True)         # experimental model estimate
    risk_level = Column(String(10), nullable=True)
    sla_breach_label = Column(Integer, nullable=True)      # synthetic outcome label (seed data only)

    # AI metadata
    ai_category = Column(String(60), nullable=True)
    ai_confidence = Column(Float, nullable=True)
    is_synthetic = Column(Boolean, default=False, index=True)

    escalations = relationship("Escalation", back_populates="complaint", cascade="all, delete-orphan")
    history = relationship("ComplaintHistory", back_populates="complaint", cascade="all, delete-orphan")


class Escalation(Base):
    """A *recommended* action. Needs human approval before it counts as taken."""
    __tablename__ = "escalations"
    id = Column(Integer, primary_key=True)
    complaint_pk = Column(Integer, ForeignKey("complaints.id"), index=True, nullable=False)
    action = Column(String(250), nullable=False)
    reason = Column(Text, nullable=False)
    urgency = Column(String(10), default="medium")
    state = Column(String(15), default="Recommended")  # Recommended | Approved | Dismissed
    created_at = Column(DateTime, default=utcnow)
    decided_at = Column(DateTime, nullable=True)
    complaint = relationship("Complaint", back_populates="escalations")


class ComplaintHistory(Base):
    __tablename__ = "complaint_history"
    id = Column(Integer, primary_key=True)
    complaint_pk = Column(Integer, ForeignKey("complaints.id"), index=True, nullable=False)
    field = Column(String(40), nullable=False)
    old_value = Column(String(250), nullable=True)
    new_value = Column(String(250), nullable=True)
    note = Column(String(250), nullable=True)
    changed_at = Column(DateTime, default=utcnow)
    complaint = relationship("Complaint", back_populates="history")
