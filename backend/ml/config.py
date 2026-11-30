"""Shared constants for CivicPulse AI.

ALL values here are ILLUSTRATIVE ASSUMPTIONS for a prototype.
They are NOT official municipal SLA timelines or department names.
"""
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATASET_PATH = BASE_DIR / "dataset" / "simulated_complaints.csv"
MODEL_DIR = BASE_DIR / "ml" / "artifacts"
MODEL_DIR.mkdir(parents=True, exist_ok=True)

RANDOM_SEED = 42

CATEGORIES = [
    "Water Supply",
    "Road & Potholes",
    "Drainage & Waterlogging",
    "Street Lighting",
    "Waste Management",
]

# Illustrative department names (generic, not official)
CATEGORY_TO_DEPARTMENT = {
    "Water Supply": "Water Supply Department",
    "Road & Potholes": "Roads & Works Department",
    "Drainage & Waterlogging": "Drainage & Storm Water Department",
    "Street Lighting": "Electrical & Lighting Department",
    "Waste Management": "Sanitation & Solid Waste Department",
}

# Illustrative SLA deadlines in days (assumption, not official)
CATEGORY_SLA_DAYS = {
    "Water Supply": 3,
    "Road & Potholes": 14,
    "Drainage & Waterlogging": 5,
    "Street Lighting": 5,
    "Waste Management": 2,
}

PRIORITIES = ["Low", "Medium", "High"]
STATUSES = ["Pending", "In Progress", "Escalated", "Resolved"]
OPEN_STATUSES = ["Pending", "In Progress", "Escalated"]

N_WARDS = 20  # illustrative wards "Ward 1" .. "Ward 20"

DATA_DISCLOSURE = (
    "SYNTHETIC DATA: all records are algorithmically generated for prototype "
    "demonstration. They are not real municipal complaints."
)
