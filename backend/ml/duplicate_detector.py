"""Duplicate / recurring issue detection: TF-IDF + cosine similarity.

Design rules:
* Complaints are NEVER merged or deleted; we only report links between them.
* Same-ward matches are the strongest signal; cross-ward matches are shown
  only if the text similarity is very high.
* Threshold is configurable (default 0.45).
* False matches can occur: generic wording ("garbage not collected") looks
  similar across unrelated locations. We therefore show location + ward and
  never call a match a "confirmed duplicate" - only a "possible related report".
"""
import re
from dataclasses import dataclass
from typing import List, Optional

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

DEFAULT_THRESHOLD = 0.45
CROSS_WARD_BONUS_THRESHOLD = 0.85
# Boilerplate that carries no issue information (openers/extras/durations)
_NOISE = re.compile(r"\b(please help|urgent|kindly look into this|request to authorities|"
                    r"residents are facing a lot of difficulty|please take action soon|"
                    r"since yesterday|for several days|for over a week|since morning)\b", re.I)


def preprocess(text: str) -> str:
    text = _NOISE.sub(" ", text.lower())
    return re.sub(r"[^a-z0-9\s]", " ", text)


@dataclass
class Record:
    complaint_id: str
    description: str
    category: Optional[str]
    ward: str
    location: str


def find_similar(query_text: str, query_ward: str, query_category: Optional[str],
                 records: List[Record], threshold: float = DEFAULT_THRESHOLD,
                 top_k: int = 5, exclude_id: Optional[str] = None) -> dict:
    """Return similar records for one query complaint against `records`."""
    pool = [r for r in records if r.complaint_id != exclude_id]
    if query_category:
        pool = [r for r in pool if r.category == query_category]
    if not pool:
        return {"matches": [], "related_count": 0, "same_ward_count": 0, "recurring": False}

    docs = [preprocess(r.description) for r in pool] + [preprocess(query_text)]
    vec = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, stop_words="english")
    try:
        mat = vec.fit_transform(docs)
    except ValueError:  # empty vocabulary
        return {"matches": [], "related_count": 0, "same_ward_count": 0, "recurring": False}
    sims = cosine_similarity(mat[-1], mat[:-1]).ravel()

    matches = []
    for r, s in zip(pool, sims):
        same_ward = r.ward == query_ward
        same_loc = r.location.strip().lower() == "" or False
        keep = (same_ward and s >= threshold) or (not same_ward and s >= CROSS_WARD_BONUS_THRESHOLD)
        if keep:
            matches.append({
                "complaint_id": r.complaint_id, "similarity": round(float(s), 3),
                "similarity_pct": round(float(s) * 100, 1), "ward": r.ward,
                "location": r.location, "same_ward": same_ward,
                "description": r.description[:160]})
    matches.sort(key=lambda m: (-m["same_ward"], -m["similarity"]))
    same_ward_count = sum(m["same_ward"] for m in matches)
    return {
        "matches": matches[:top_k],
        "related_count": len(matches),
        "same_ward_count": same_ward_count,
        # heuristic: 3+ similar same-ward reports => potential recurring issue
        "recurring": same_ward_count >= 3,
    }
