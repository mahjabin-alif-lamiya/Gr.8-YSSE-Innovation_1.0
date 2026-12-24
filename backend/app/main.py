from __future__ import annotations

import asyncio
import json
import logging
import secrets
import time
import uuid
from contextlib import asynccontextmanager
from datetime import timedelta
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import case, func, select, text
from sqlalchemy.exc import SQLAlchemyError
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.sessions import SessionMiddleware

from . import accounts, assistant, campaigns, config, history
from .db import (CLEARED, Alert, Analysis, AuditLog, Indicator, Report, SessionLocal, User, blocked_hosts, create_tables,
                 import_blocklist_file, now, purge_old)
from .detectors import Engine, ModelsUnavailable
from .feed import refresh_forever
from .preprocess import MAX_LINKS, parse_link, prepare
from .rules import blockable
from .schemas import (AlertOut, AlertUpdate, AnalyzeRequest, AnalyzeResponse, CampaignUpdate, LoginRequest, ReportRequest)
from .security import RateLimit, hash_password, require_admin, verify_password

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
log = logging.getLogger("sentinel")


def _prepare_database() -> bool:
    try:
        create_tables()
        with SessionLocal.begin() as db:
            log.info("Blocklist entries imported: %d", import_blocklist_file(db))
            if config.ADMIN_EMAIL and config.ADMIN_PASSWORD:
                user = db.scalar(select(User).where(User.email == config.ADMIN_EMAIL))
                if not user:
                    db.add(User(email=config.ADMIN_EMAIL, password_hash=hash_password(config.ADMIN_PASSWORD)))
                elif not verify_password(user.password_hash, config.ADMIN_PASSWORD):  # the setting was changed
                    user.password_hash = hash_password(config.ADMIN_PASSWORD)
            elif not db.scalar(select(User)):
                log.warning("No administrator exists. Set ADMIN_EMAIL and ADMIN_PASSWORD.")
        return True
    except SQLAlchemyError as exc:
        log.error("Database unavailable at startup (%s): analysis still works, nothing is saved", type(exc).__name__)
        return False


async def _background(database_ready: bool) -> None:
    while not database_ready:  # a sleeping or restarting database must not need an API restart
        await asyncio.sleep(config.DB_RETRY_SECONDS)
        database_ready = await asyncio.to_thread(_prepare_database)
    if config.FEED_URL:
        await refresh_forever(config.FEED_URL)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.engine = Engine(config.MODELS_DIR)
    app.state.purged_on = None
    ready = _prepare_database()
    if not config.SESSION_SECRET:
        log.warning("SESSION_SECRET is not set: administrators are signed out at every restart")
    task = asyncio.create_task(_background(ready))
    yield
    task.cancel()


app = FastAPI(title="SentinelAI API", version="1.0.0", lifespan=lifespan)
app.add_middleware(SessionMiddleware, secret_key=config.SESSION_SECRET or secrets.token_hex(32),
                   session_cookie="sentinel_session", max_age=8 * 3600, same_site="strict",
                   https_only=config.COOKIE_SECURE)
app.include_router(accounts.router)
app.include_router(history.router)
app.include_router(assistant.router)


@app.middleware("http")
async def guard_and_log(request: Request, call_next):
    rid, start = uuid.uuid4().hex[:12], time.perf_counter()
    length = request.headers.get("content-length", "0")
    if request.method in ("POST", "PATCH") and "content-length" not in request.headers:
        response = _error(411, "LENGTH_REQUIRED", "Send a Content-Length header.")
    elif not length.isdecimal() or int(length) > config.MAX_BODY_BYTES:
        response = _error(413, "TOO_LARGE", "The request is too large.")
    else:
        response = await call_next(request)
    response.headers["X-Request-ID"] = rid
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "no-store"
    # Method, path, status and time only: message text never reaches the log.
    log.info("%s %s %s %s %.0fms", rid, request.method, request.url.path, response.status_code,
             1000 * (time.perf_counter() - start))
    return response


# Every error has one shape: {"error": {"code", "message"}}
def _error(status: int, code: str, message: str, headers=None) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status, headers=headers)


@app.exception_handler(StarletteHTTPException)  # also covers unknown addresses and methods
async def http_error(_: Request, exc: StarletteHTTPException):
    code = {404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}.get(exc.status_code, "ERROR")
    d = exc.detail if isinstance(exc.detail, dict) else {"code": code, "message": str(exc.detail)}
    return _error(exc.status_code, d["code"], d["message"], exc.headers)


@app.exception_handler(RequestValidationError)
async def invalid_input(_: Request, exc: RequestValidationError):
    # Never echo the input back: it can hold an OTP or a password.
    first = exc.errors()[0]
    field = ".".join(str(p) for p in first["loc"] if p != "body")
    return _error(422, "INVALID_INPUT", f"{field}: {first['msg'].removeprefix('Value error, ')}".lstrip(": "))


@app.exception_handler(SQLAlchemyError)
async def database_error(_: Request, exc: SQLAlchemyError):
    log.error("Database error: %s", type(exc).__name__)
    return _error(503, "DATABASE_UNAVAILABLE", "The database is not available. Try again shortly.")


@app.exception_handler(Exception)
async def unexpected_error(_: Request, exc: Exception):
    return _error(500, "ERROR", "Something went wrong.")


@app.exception_handler(ModelsUnavailable)
async def models_error(_: Request, __: ModelsUnavailable):
    return _error(503, "MODELS_UNAVAILABLE", "The detection models are not available, so no verdict can be given.")


def _purge_daily() -> None:
    if app.state.purged_on != now().date():
        with SessionLocal.begin() as db:
            purge_old(db)
        app.state.purged_on = now().date()


# --- public ------------------------------------------------------------------------------------------------------------
@app.post("/api/v1/analyze", response_model=AnalyzeResponse, dependencies=[Depends(RateLimit(60))])
def analyze(body: AnalyzeRequest):
    prep = prepare(body.text)
    if len(prep.links) > MAX_LINKS:
        raise HTTPException(422, {"code": "TOO_MANY_LINKS", "message": f"Send at most {MAX_LINKS} links at a time."})
    hosts = [h for x in prep.links for h in (x.host, x.registered)]
    try:
        _purge_daily()
        with SessionLocal() as db:
            blocked = blocked_hosts(db, hosts)
            confirmed = campaigns.already_confirmed(db, prep)
        db_ok = True
    except SQLAlchemyError:
        log.error("Database unavailable: threat list not checked")
        blocked, confirmed, db_ok = set(), False, False

    result = app.state.engine.analyze_prepared(prep, blocked, confirmed)
    if hosts and not db_ok:
        result["detectors"].append({"name": "threat_feed", "risk": None, "status": "unavailable"})

    saved_id = None
    if db_ok and body.save:
        stored = {k: result[k] for k in ("detectors", "reasons", "links", "highlights", "conflict")}
        domain = max(result["links"], key=lambda x: x["risk"] or 0)["domain"] if result["links"] else None
        kind = "link" if any(d["name"] == "text_model" and d["status"] == "not_applicable"
                             for d in result["detectors"]) else "message"
        try:
            with SessionLocal.begin() as db:
                row = Analysis(input_type=kind, masked_text=prep.text, link_domain=domain and domain[:255],
                               score=result["score"], verdict=result["verdict"], scam_type=result["scam_type"],
                               detector_output=stored, model_version=result["model_version"])
                db.add(row)
                db.flush()
                if result["verdict"] in ("needs_review", "high_risk"):
                    db.add(Alert(analysis_id=row.id))
                saved_id = row.id
        except SQLAlchemyError:
            log.error("Analysis could not be saved")
            saved_id = None
    return {"id": saved_id, "saved": saved_id is not None, **result}


@app.post("/api/v1/reports", status_code=201, dependencies=[Depends(RateLimit(10))])
def create_report(body: ReportRequest):
    """A report opens a case for a person. It never changes a score or a model."""
    with SessionLocal.begin() as db:
        # The lock makes two reports at the same moment share one case.
        if not db.get(Analysis, body.analysis_id, with_for_update=True):
            raise HTTPException(404, {"code": "NOT_FOUND", "message": "That analysis does not exist or has expired."})
        report = Report(analysis_id=body.analysis_id, reason=body.reason, comment_masked=prepare(body.comment).text)
        db.add(report)
        alert = db.scalar(select(Alert).where(Alert.analysis_id == body.analysis_id))
        if not alert:
            db.add(Alert(analysis_id=body.analysis_id))
        elif alert.status == "resolved":  # new evidence needs a second look; the old decision and note stay visible
            alert.status, alert.resolved_at = "open", None
        db.flush()
        return {"id": report.id}


@app.get("/api/v1/metrics")
def metrics():
    try:
        data = json.loads((config.MODELS_DIR / "metrics.json").read_text())
    except (OSError, ValueError):
        raise HTTPException(404, {"code": "METRICS_MISSING", "message": "No evaluation results have been saved yet."})
    return data


@app.get("/health")
def health():
    try:
        with SessionLocal() as db:
            db.execute(text("select 1"))
        database = "ok"
    except SQLAlchemyError:
        database = "unavailable"
    eng = app.state.engine
    detectors = {n: "ok" if n in eng.models else "unavailable" for n in ("text_model", "link_model", "similarity", "anomaly")}
    healthy = database == "ok" and all(v == "ok" for v in detectors.values())
    return {"status": "ok" if healthy else "degraded", "database": database, "detectors": detectors,
            "model_version": eng.version}


# --- administrator -----------------------------------------------------------------------------------------------------
@app.post("/api/v1/auth/login", dependencies=[Depends(RateLimit(5))])
def login(body: LoginRequest, request: Request):
    with SessionLocal.begin() as db:
        user = db.scalar(select(User).where(User.email == body.email.strip().lower()))
        ok = verify_password(user.password_hash if user else None, body.password)
        db.add(AuditLog(user_id=user.id if user else None, action="login" if ok else "login_failed"))
    if not ok:
        raise HTTPException(401, {"code": "WRONG_LOGIN", "message": "The email or password is wrong."})
    request.session.clear()
    request.session["user_id"] = user.id
    return {"email": user.email, "role": user.role}


@app.post("/api/v1/auth/logout", status_code=204)
def logout(request: Request):
    request.session.clear()


@app.get("/api/v1/auth/me")
def me(user: User = Depends(require_admin)):
    return {"email": user.email, "role": user.role}


def _reports(db, analysis_ids: list[str]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for r in db.scalars(select(Report).where(Report.analysis_id.in_(analysis_ids)).order_by(Report.created_at.desc())):
        out.setdefault(r.analysis_id, []).append({"reason": r.reason, "comment": r.comment_masked, "created_at": r.created_at})
    return out


def _alert_out(alert: Alert, a: Analysis, reports: list[dict]) -> dict:
    return {
        "id": alert.id, "status": alert.status, "decision": alert.decision, "note": alert.note,
        "created_at": alert.created_at, "resolved_at": alert.resolved_at, "report_count": len(reports), "reports": reports[:20],
        "analysis": {"id": a.id, "created_at": a.created_at.isoformat(), "input_type": a.input_type,
                     "masked_text": a.masked_text, "link_domain": a.link_domain, "score": a.score,
                     "verdict": a.verdict, "scam_type": a.scam_type, "model_version": a.model_version,
                     **a.detector_output},
    }


@app.get("/api/v1/alerts", response_model=list[AlertOut], dependencies=[Depends(require_admin)])
def list_alerts(status: Literal["open", "resolved", "all"] = "open", limit: int = 50,
                offset: Annotated[int, Query(ge=0, le=1_000_000)] = 0):
    q = select(Alert, Analysis).join(Analysis, Alert.analysis_id == Analysis.id)
    if status != "all":
        q = q.where(Alert.status == status)
    q = q.order_by(case((Analysis.verdict == "needs_review", 0), else_=1), Alert.created_at.desc())
    with SessionLocal() as db:
        rows = db.execute(q.limit(max(1, min(limit, 100))).offset(offset)).all()
        reports = _reports(db, [a.id for _, a in rows])
        return [_alert_out(alert, a, reports.get(a.id, [])) for alert, a in rows]


def _learn_from_decision(db, analysis: Analysis, decision: str, user: User) -> None:
    """A person's decision updates the threat list at once. Models change only through the training pipeline."""
    links = [(x["risk"] or 0, parse_link(x["host"])) for x in analysis.detector_output["links"]]
    links = [(risk, x) for risk, x in links if x and blockable(x)]
    if decision == "confirmed_scam" and links:
        host = max(links, key=lambda p: p[0])[1].host
        found = db.scalar(select(Indicator).where(Indicator.value == host))
        expires = now() + timedelta(days=config.INDICATOR_DAYS)
        if found:
            found.expires_at = expires
            if found.source == CLEARED:
                found.source = "admin"
        else:
            db.add(Indicator(value=host, source="admin", expires_at=expires))
        db.add(AuditLog(user_id=user.id, action="indicator_added", target_id=host[:64]))
    elif decision == "false_alarm":
        for _, link in links:
            for found in db.scalars(select(Indicator).where(Indicator.value.in_([link.host, link.registered]),
                                                            Indicator.source != CLEARED)):
                found.source, found.expires_at = CLEARED, now() + timedelta(days=config.INDICATOR_DAYS)
                db.add(AuditLog(user_id=user.id, action="indicator_removed", target_id=link.host[:64]))


def _decide(db, alert: Alert, body: AlertUpdate, user: User) -> Analysis:
    alert.status, alert.decision, alert.note = "resolved", body.decision, prepare(body.note).text
    alert.assigned_to, alert.resolved_at = user.id, now()
    db.add(AuditLog(user_id=user.id, action=f"alert_{body.decision}", target_id=alert.id))
    analysis = db.get(Analysis, alert.analysis_id)
    _learn_from_decision(db, analysis, body.decision, user)
    db.flush()
    return analysis


@app.patch("/api/v1/alerts/{alert_id}", response_model=AlertOut)
def resolve_alert(alert_id: str, body: AlertUpdate, user: User = Depends(require_admin)):
    with SessionLocal.begin() as db:
        alert = db.get(Alert, alert_id)
        if not alert:
            raise HTTPException(404, {"code": "NOT_FOUND", "message": "That case does not exist."})
        analysis = _decide(db, alert, body, user)
        return _alert_out(alert, analysis, _reports(db, [analysis.id]).get(analysis.id, []))


@app.get("/api/v1/campaigns", dependencies=[Depends(require_admin)])
def list_campaigns():
    with SessionLocal() as db:
        return campaigns.find(db)


@app.post("/api/v1/campaigns/resolve")
def resolve_campaign(body: CampaignUpdate, user: User = Depends(require_admin)):
    """One decision for every case the administrator saw in the group. Cases already resolved are left alone."""
    with SessionLocal.begin() as db:
        found = db.scalars(select(Alert).where(Alert.id.in_(body.alert_ids), Alert.status == "open")).all()
        for alert in found:
            _decide(db, alert, body, user)
        return {"resolved": len(found)}


@app.get("/api/v1/stats", dependencies=[Depends(require_admin)])
def stats(days: int = 30):
    days = max(1, min(days, config.RETENTION_DAYS))
    since = now() - timedelta(days=days)
    day = func.date(Analysis.created_at)
    with SessionLocal() as db:
        def count_by(col):
            return db.execute(select(col, func.count()).where(Analysis.created_at >= since).group_by(col)).all()

        by_day: dict[str, dict] = {}
        for d, verdict, n in db.execute(select(day, Analysis.verdict, func.count())
                                        .where(Analysis.created_at >= since).group_by(day, Analysis.verdict)):
            by_day.setdefault(str(d), {})[verdict] = n
        return {
            "days": days, "total": sum(n for _, n in count_by(Analysis.input_type)),
            "by_verdict": dict(map(tuple, count_by(Analysis.verdict))),
            "by_scam_type": {k: n for k, n in count_by(Analysis.scam_type) if k != "none"},
            "by_day": [{"date": d, **v} for d, v in sorted(by_day.items())],
            "open_alerts": db.scalar(select(func.count(Alert.id)).where(Alert.status == "open")),
            "blocklist_size": db.scalar(select(func.count(Indicator.id)).where(Indicator.expires_at > now(),
                                                                                   Indicator.source != CLEARED)),
        }
