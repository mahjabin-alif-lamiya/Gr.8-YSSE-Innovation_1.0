"""Optional accounts for ordinary users.

Administrators live in another table with another cookie, so nothing here can lead to an administrator session.
"""
from __future__ import annotations

import hashlib
import re
import secrets
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from . import config
from .db import Account, AccountSession, SessionLocal, now
from .schemas import AccountOut, AccountRequest, LoginRequest
from .security import RateLimit, hash_password, verify_password

router = APIRouter(prefix="/api/v1/account")
COOKIE = "sentinel_account"
SESSION_LIFE = timedelta(days=7)
_EMAIL = re.compile(r"[^\s@<>\"',;:]+@[^\s@<>\"',;:]+\.[^\s@<>\"',;:]+")
_COMMON = {"password", "password1", "password123", "passw0rd", "p@ssw0rd", "p@ssword", "qwerty123", "qwertyui",
           "qwertyuiop", "1q2w3e4r", "1qaz2wsx", "abcd1234", "abc12345", "admin123", "administrator", "iloveyou",
           "bangladesh", "bangladesh123", "welcome1", "welcome123", "letmein1", "sunshine", "princess", "football"}


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()  # a leaked table must not hold usable cookies


def current_account(request: Request) -> Account:
    token = request.cookies.get(COOKIE)
    if token:
        with SessionLocal() as db:
            account = db.scalar(select(Account).join(AccountSession, AccountSession.account_id == Account.id)
                                .where(AccountSession.id == _digest(token), AccountSession.expires_at > now()))
        if account:
            return account
    raise HTTPException(401, {"code": "LOGIN_REQUIRED", "message": "Sign in to use this."})


def _start_session(db, request: Request, account: Account) -> str:
    """A new random value at every sign-in, so a value planted before it is worthless."""
    if old := request.cookies.get(COOKIE):
        db.execute(delete(AccountSession).where(AccountSession.id == _digest(old)))
    token = secrets.token_urlsafe(32)
    db.add(AccountSession(id=_digest(token), account_id=account.id, expires_at=now() + SESSION_LIFE))
    return token


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(COOKIE, token, max_age=int(SESSION_LIFE.total_seconds()), httponly=True, samesite="strict",
                        secure=config.COOKIE_SECURE)


def _refuse_weak(email: str, password: str) -> None:
    low = password.lower()
    if len(password) < 8 or low in _COMMON or low.isdigit() or len(set(low)) < 4 or low in (email, email.split("@")[0]):
        raise HTTPException(422, {"code": "WEAK_PASSWORD", "message": "Use at least 8 characters that are hard to guess, "
                                                                      "not only digits and not your email."})


@router.post("/register", status_code=201, response_model=AccountOut, dependencies=[Depends(RateLimit(5))])
def register(body: AccountRequest, request: Request, response: Response):
    email = body.email.strip().lower()
    if not _EMAIL.fullmatch(email):
        raise HTTPException(422, {"code": "INVALID_INPUT", "message": "email: Enter a valid email address."})
    _refuse_weak(email, body.password)
    account = Account(email=email, password_hash=hash_password(body.password))
    try:
        with SessionLocal.begin() as db:
            db.add(account)
            db.flush()  # the unique email decides between two registrations at the same moment
            token = _start_session(db, request, account)
    except IntegrityError:
        raise HTTPException(409, {"code": "EMAIL_TAKEN", "message": "An account with this email already exists."})
    _set_cookie(response, token)
    return account


@router.post("/login", response_model=AccountOut, dependencies=[Depends(RateLimit(5))])
def login(body: LoginRequest, request: Request, response: Response):
    with SessionLocal() as db:
        account = db.scalar(select(Account).where(Account.email == body.email.strip().lower()))
    if not verify_password(account.password_hash if account else None, body.password):
        raise HTTPException(401, {"code": "WRONG_LOGIN", "message": "The email or password is wrong."})
    with SessionLocal.begin() as db:
        token = _start_session(db, request, account)
    _set_cookie(response, token)
    return account


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response):
    if token := request.cookies.get(COOKIE):
        with SessionLocal.begin() as db:
            db.execute(delete(AccountSession).where(AccountSession.id == _digest(token)))
    response.delete_cookie(COOKIE, httponly=True, samesite="strict", secure=config.COOKIE_SECURE)


@router.get("/me", response_model=AccountOut)
def me(account: Account = Depends(current_account)):
    return account
