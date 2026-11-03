import os
import time
from collections import defaultdict, deque
from pathlib import Path
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from . import agent, data, db, lens as lens_mod, stats as stats_mod
from .model import load

app = FastAPI(title="FANPULSE API", version="2.0.0")
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",")],
                   allow_methods=["*"], allow_headers=["*"])
_hits: dict = defaultdict(deque)


def rate_limit(request: Request):
    """Tiny per-IP limiter (60 req/min) so a public demo cannot burn the LLM key."""
    ip, now = (request.client.host if request.client else "x"), time.time()
    q = _hits[ip]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= 60:
        raise HTTPException(429, "Too many requests - try again in a minute.")
    q.append(now)


@app.on_event("startup")
def _startup():
    data.seed()


def get_match(match_id: str):
    try:
        return load(match_id)
    except KeyError:
        raise HTTPException(404, "Unknown match")


class Scenario(BaseModel):
    ball: int = Field(ge=0, le=200)
    balls: list[tuple[int, bool]] = Field(min_length=1, max_length=6, description="[runs, wicket] per delivery")


class Ask(BaseModel):
    question: str = Field(min_length=2, max_length=300)
    lens: str = "casual"
    ball: int = Field(ge=0, le=200, default=0)


@app.get("/health")
def health():
    from .llm import provider
    return {"status": "ok", "ai_provider": provider()}


@app.get("/api/matches/{match_id}/stats")
def stats(match_id: str, ball: int = Query(ge=0, le=200)):
    m = get_match(match_id)
    return stats_mod.compute(m, min(ball, len(m.deliveries)))


@app.get("/api/matches/{match_id}")
def match(match_id: str):
    m = get_match(match_id)
    return {"meta": {k: m.meta[k] for k in ("id", "title", "batting", "bowling", "target", "data_mode")},
            "venue": m.venue, "deliveries": [{**d, "label": m.label(d)} for d in m.deliveries],
            "frames": [f.public() for f in m.frames], "key_moments": m.key_indices(),
            "duration": m.deliveries[-1]["video_ts"] + lens_mod.WINDOW_S}


@app.get("/api/matches/{match_id}/lens", dependencies=[Depends(rate_limit)])
def lens(match_id: str, t: float = Query(ge=0, le=36000), lens: str = "casual"):
    return lens_mod.at_time(get_match(match_id), t, lens)


@app.get("/api/matches/{match_id}/impact", dependencies=[Depends(rate_limit)])
def impact(match_id: str, ball: int = Query(ge=1), lens: str = "casual"):
    m = get_match(match_id)
    if ball > len(m.deliveries):
        raise HTTPException(404, "No such delivery")
    return {**lens_mod.insight(m, ball, lens), "before": m.frames[ball - 1].public(), "after": m.frames[ball].public(),
            "delta": lens_mod.facts_for(m, ball)["delta"]}


@app.post("/api/matches/{match_id}/scenario")
def scenario(match_id: str, req: Scenario):
    m = get_match(match_id)
    if req.ball > len(m.deliveries):
        raise HTTPException(422, "ball out of range")
    from copy import deepcopy
    from .engine import apply_delivery, state_delta
    start = m.frames[req.ball]
    h = deepcopy(start)
    for runs, w in req.balls:
        apply_delivery(h, min(6, max(0, runs)), w)
    return {"before": start.public(), "after": h.public(), "delta": state_delta(start, h),
            "note": "Hypothetical deliveries from the current playhead; the replay is not changed."}


@app.post("/api/matches/{match_id}/ask", dependencies=[Depends(rate_limit)])
def ask(match_id: str, req: Ask):
    m = get_match(match_id)
    res = agent.answer(m, req.question, req.lens, min(req.ball, len(m.deliveries)))
    with db.conn() as c:
        c.execute("INSERT INTO ask_log(match_id,question,lens,source,tools) VALUES(?,?,?,?,?)",
                  (match_id, req.question, req.lens, res["source"], ",".join(res["tools"])))
    return res


STATIC = Path(os.getenv("STATIC_DIR", Path(__file__).resolve().parent.parent / "static"))
if STATIC.exists():
    app.mount("/", StaticFiles(directory=STATIC, html=True), name="web")
