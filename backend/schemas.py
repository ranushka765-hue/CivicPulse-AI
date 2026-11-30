from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from ml.config import CATEGORIES, OPEN_STATUSES, PRIORITIES, STATUSES


def _clean(v: Optional[str]) -> Optional[str]:
    return " ".join(v.split()) if isinstance(v, str) else v


class ComplaintCreate(BaseModel):
    citizen_name: Optional[str] = Field(None, max_length=80)
    title: str = Field(..., min_length=5, max_length=150)
    description: str = Field(..., min_length=15, max_length=2000)
    category: Optional[str] = None            # optional: AI classifies if omitted
    ward: str = Field(..., min_length=1, max_length=40)
    location: str = Field(..., min_length=3, max_length=200)
    submission_date: Optional[datetime] = None

    @field_validator("title", "description", "ward", "location", "citizen_name", mode="before")
    @classmethod
    def strip_ws(cls, v):
        return _clean(v)

    @field_validator("category")
    @classmethod
    def valid_category(cls, v):
        if v in (None, ""):
            return None
        if v not in CATEGORIES:
            raise ValueError(f"category must be one of {CATEGORIES}")
        return v


class AnalyzeRequest(BaseModel):
    description: str = Field(..., min_length=15, max_length=2000)
    ward: str = Field(..., min_length=1, max_length=40)
    location: Optional[str] = Field(None, max_length=200)
    category: Optional[str] = None
    days_open: float = Field(0.0, ge=0, le=365)

    @field_validator("description", "ward", "location", mode="before")
    @classmethod
    def strip_ws(cls, v):
        return _clean(v)

    @field_validator("category")
    @classmethod
    def valid_category(cls, v):
        if v in (None, ""):
            return None
        if v not in CATEGORIES:
            raise ValueError(f"category must be one of {CATEGORIES}")
        return v


class ComplaintUpdate(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    department: Optional[str] = Field(None, max_length=120)
    note: Optional[str] = Field(None, max_length=250)
    escalation_id: Optional[int] = None
    escalation_decision: Optional[str] = None   # "Approved" | "Dismissed"

    @field_validator("status")
    @classmethod
    def v_status(cls, v):
        if v is not None and v not in STATUSES:
            raise ValueError(f"status must be one of {STATUSES}")
        return v

    @field_validator("priority")
    @classmethod
    def v_priority(cls, v):
        if v is not None and v not in PRIORITIES:
            raise ValueError(f"priority must be one of {PRIORITIES}")
        return v

    @field_validator("escalation_decision")
    @classmethod
    def v_decision(cls, v):
        if v is not None and v not in ("Approved", "Dismissed"):
            raise ValueError("escalation_decision must be 'Approved' or 'Dismissed'")
        return v


class ComplaintOut(BaseModel):
    """Public/list view: no citizen name."""
    model_config = ConfigDict(from_attributes=True)
    complaint_id: str
    created_at: datetime
    title: str
    description: str
    category: str
    ward: str
    location: str
    department: str
    priority: str
    status: str
    days_open: float
    sla_days: int
    sla_probability: Optional[float] = None
    risk_level: Optional[str] = None
    is_synthetic: bool = False


class ComplaintList(BaseModel):
    total: int
    limit: int
    offset: int
    items: List[ComplaintOut]


class HealthOut(BaseModel):
    status: str
    database: str
    models_loaded: bool
    complaints: int
    note: str


# Loosely typed on purpose: analysis payloads are nested explanations.
AnalysisOut = Dict[str, Any]
