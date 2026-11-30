import logging
import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

load_dotenv()

from database import Base, SessionLocal, engine, get_db  # noqa: E402
from ml import classifier, sla_predictor  # noqa: E402
from models import Complaint  # noqa: E402
from routers import complaints, insights  # noqa: E402
from schemas import HealthOut  # noqa: E402
from services.seed import seed_complaints_if_empty, seed_reference_data  # noqa: E402

log = logging.getLogger("civicpulse")


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    classifier.load()       # trains once if artifacts are missing, then caches
    sla_predictor.load()
    db = SessionLocal()
    try:
        seed_reference_data(db)
        if os.getenv("AUTO_SEED", "true").lower() == "true":
            n = seed_complaints_if_empty(db)
            if n:
                log.info("Seeded %d SYNTHETIC complaints", n)
    finally:
        db.close()
    yield


app = FastAPI(
    title="CivicPulse AI API",
    description="Predict. Prioritize. Resolve. Decision-support prototype - trained on SYNTHETIC data.",
    version="0.1.0", lifespan=lifespan)

origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False,
                   allow_methods=["GET", "POST", "PATCH"], allow_headers=["*"])

app.include_router(complaints.router)
app.include_router(insights.router)


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    log.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.get("/api/health", response_model=HealthOut, tags=["system"])
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected", "models_loaded": True,
            "complaints": db.query(Complaint).count(),
            "note": "Decision-support prototype; models trained on synthetic data."}
