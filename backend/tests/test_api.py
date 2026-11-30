"""API tests (need: pip install -r requirements.txt). Run:  python -m pytest tests -q"""
import os
os.environ["DATABASE_URL"] = "sqlite:///./test_civicpulse.db"
os.environ["AUTO_SEED"] = "true"

from fastapi.testclient import TestClient  # noqa: E402

from main import app  # noqa: E402

DEMO = {"title": "Waterlogging in our colony", "ward": "Ward 18", "location": "Community Hall Lane near the bus stop",
        "description": "Heavy waterlogging near our residential area after continuous rainfall. "
                       "The drainage system has been blocked for several days."}


def test_full_flow():
    with TestClient(app) as c:
        assert c.get("/api/health").json()["status"] == "ok"
        before = c.get("/api/dashboard").json()["totals"]["total"]
        r = c.post("/api/complaints", json=DEMO)
        assert r.status_code == 201
        body = r.json()
        assert body["analysis"]["classification"]["category"] == "Drainage & Waterlogging"
        cid = body["complaint_id"]
        assert c.get("/api/dashboard").json()["totals"]["total"] == before + 1
        d = c.get(f"/api/complaints/{cid}").json()
        assert d["escalations"] is not None and "analysis" in d
        assert "citizen_name" not in c.get("/api/complaints").json()["items"][0]
        p = c.patch(f"/api/complaints/{cid}", json={"status": "In Progress"})
        assert p.status_code == 200 and p.json()["status"] == "In Progress"
        assert c.get("/api/analytics").status_code == 200
        assert len(c.get("/api/wards").json()["wards"]) == 20
        assert c.post("/api/analyze", json={"description": DEMO["description"], "ward": "Ward 18"}).status_code == 200


def test_validation_and_errors():
    with TestClient(app) as c:
        assert c.post("/api/complaints", json={**DEMO, "description": "short"}).status_code == 422
        assert c.post("/api/complaints", json={**DEMO, "ward": "Ward 999"}).status_code == 422
        assert c.post("/api/complaints", json={**DEMO, "category": "Nonsense"}).status_code == 422
        assert c.get("/api/complaints/NOPE").status_code == 404
        assert c.patch("/api/complaints/NOPE", json={"status": "Resolved"}).status_code == 404
        assert c.get("/api/complaints?limit=100000").status_code == 422
