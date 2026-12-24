"""Private history: checks that a signed-in user chose to keep. Every query is limited to the owner's own records."""
from __future__ import annotations

from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError

from . import config
from .accounts import current_account
from .db import Account, Analysis, SavedCheck, SessionLocal, now
from .detectors import advice_for
from .schemas import HistoryItem, HistoryPage, HistoryRecord, SaveRequest
from .security import RateLimit

router = APIRouter(prefix="/api/v1/history")
RecordId = Annotated[str, Path(pattern=r"^[0-9a-f]{32}$")]


def _mine(account: Account):
    """Every history query starts here: only this account's records, and only inside the retention period."""
    return (SavedCheck.account_id == account.id, SavedCheck.created_at > now() - timedelta(days=config.RETENTION_DAYS))


def _record(row: SavedCheck) -> dict:
    out = row.detector_output
    advice = advice_for(row.verdict, out["reasons"], bool(out["links"]))
    return {**out, **{k: getattr(row, k) for k in ("id", "created_at", "input_type", "masked_text", "score", "verdict",
                                                   "scam_type", "model_version")},
            "advice_code": advice[0], "advice_codes": advice}


def _missing() -> HTTPException:
    return HTTPException(404, {"code": "NOT_FOUND", "message": "That record does not exist or has expired."})


@router.post("", status_code=201, response_model=HistoryRecord, dependencies=[Depends(RateLimit(30))])
def save_check(body: SaveRequest, response: Response, account: Account = Depends(current_account)):
    same = select(SavedCheck).where(*_mine(account), SavedCheck.analysis_id == body.analysis_id)
    with SessionLocal() as db:
        found, source = db.scalar(same), db.get(Analysis, body.analysis_id)
    if not found:
        if not source:
            raise HTTPException(404, {"code": "NOT_FOUND", "message": "That analysis does not exist or has expired."})
        found = SavedCheck(account_id=account.id, analysis_id=source.id, **{
            k: getattr(source, k) for k in ("created_at", "input_type", "masked_text", "score", "verdict", "scam_type",
                                            "detector_output", "model_version")})
        try:
            with SessionLocal.begin() as db:
                db.add(found)
            return _record(found)
        except IntegrityError:  # saved by a second click a moment ago
            with SessionLocal() as db:
                found = db.scalar(same)
            if not found:
                raise _missing()
    response.status_code = 200
    return _record(found)


@router.get("", response_model=HistoryPage)
def list_history(account: Account = Depends(current_account), limit: Annotated[int, Query(ge=1, le=100)] = 20,
                 offset: Annotated[int, Query(ge=0, le=1_000_000)] = 0):
    with SessionLocal() as db:
        rows = db.scalars(select(SavedCheck).where(*_mine(account))
                          .order_by(SavedCheck.created_at.desc(), SavedCheck.id).limit(limit).offset(offset)).all()
        total = db.scalar(select(func.count(SavedCheck.id)).where(*_mine(account)))
    return {"total": total, "items": [{**HistoryItem.model_validate(r).model_dump(), "masked_text": r.masked_text[:200]}
                                      for r in rows]}


@router.get("/{record_id}", response_model=HistoryRecord)
def get_history(record_id: RecordId, account: Account = Depends(current_account)):
    with SessionLocal() as db:
        row = db.scalar(select(SavedCheck).where(*_mine(account), SavedCheck.id == record_id))
    if not row:
        raise _missing()
    return _record(row)


@router.delete("/{record_id}", status_code=204)
def delete_history(record_id: RecordId, account: Account = Depends(current_account)):
    with SessionLocal.begin() as db:
        if not db.execute(delete(SavedCheck).where(*_mine(account), SavedCheck.id == record_id)).rowcount:
            raise _missing()
