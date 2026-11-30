"""Transparent rule layers: priority suggestion + escalation recommendations.

Rules are deliberately simple and readable so every recommendation can be
explained to an official. Nothing here takes action automatically: output is a
*recommendation* that a human must approve.
"""
from typing import List

URGENT_TERMS = {
    "accident": "mentions an accident", "injur": "mentions injury", "dangerous": "described as dangerous",
    "unsafe": "described as unsafe", "contaminated": "mentions contamination", "burst": "mentions a burst pipe/main",
    "overflowing": "mentions overflow", "hospital": "near a hospital", "school": "near a school",
    "elderly": "elderly residents affected", "children": "children affected",
    "entered": "water entering houses", "live wire": "mentions live wire", "hanging": "mentions hanging wires",
}


def suggest_priority(text: str, category: str, sla_probability: float, related_same_ward: int) -> dict:
    t = text.lower()
    reasons: List[str] = []
    score = 0
    for term, why in URGENT_TERMS.items():
        if term in t:
            score += 1
            reasons.append(f"Text {why}")
    if category == "Drainage & Waterlogging" and any(w in t for w in ("rain", "waterlog", "flood", "entered")):
        score += 1
        reasons.append("Rain-related waterlogging can worsen quickly")
    if sla_probability >= 0.65:
        score += 2
        reasons.append(f"High estimated SLA breach risk ({sla_probability:.0%})")
    elif sla_probability >= 0.35:
        score += 1
        reasons.append(f"Moderate estimated SLA breach risk ({sla_probability:.0%})")
    if related_same_ward >= 3:
        score += 1
        reasons.append(f"{related_same_ward} similar reports in the same ward")
    level = "High" if score >= 3 else ("Medium" if score >= 1 else "Low")
    if not reasons:
        reasons.append("No urgency indicators found in text or risk model")
    return {"priority": level, "score": score, "reasons": reasons}


def recommend_actions(category: str, department: str, status: str, priority: str,
                      sla_probability: float, risk_level: str, days_open: float,
                      sla_days: int, related_same_ward: int, recurring: bool,
                      department_backlog: float, backlog_high_threshold: float = 30) -> List[dict]:
    """Return a list of {action, why, urgency}. Always requires human approval."""
    if status == "Resolved":
        return [{"action": "No action needed", "why": "Complaint is marked resolved.", "urgency": "none",
                 "requires_human_approval": False}]
    recs = []
    if days_open > sla_days:
        recs.append({"action": f"Escalate overdue complaint to {department} supervisor",
                     "why": f"Open {days_open:.1f} days; assumed SLA for {category} is {sla_days} days.",
                     "urgency": "high"})
    if risk_level == "High" and days_open <= sla_days:
        recs.append({"action": f"Send priority reminder to {department}",
                     "why": f"Estimated SLA breach probability {sla_probability:.0%} before the deadline passes.",
                     "urgency": "medium"})
    if recurring:
        extra = " (rain-related; prioritise before next forecast rainfall)" if category == "Drainage & Waterlogging" else ""
        recs.append({"action": f"Flag recurring {category} issue for ward-level inspection{extra}",
                     "why": f"{related_same_ward} similar reports found in the same ward.", "urgency": "high"})
    if department_backlog >= backlog_high_threshold and risk_level != "Low":
        recs.append({"action": f"Notify supervisor: review {department} workload",
                     "why": f"Department backlog is {department_backlog:.0f} open items (threshold {backlog_high_threshold:.0f}).",
                     "urgency": "medium"})
    if priority == "High" and not recs:
        recs.append({"action": f"Assign promptly to {department}", "why": "Marked high priority.", "urgency": "medium"})
    if not recs:
        recs.append({"action": "Monitor - no escalation needed now",
                     "why": "Low estimated risk, not overdue, no recurring pattern detected.", "urgency": "low"})
    for r in recs:
        r["requires_human_approval"] = True
    return recs
