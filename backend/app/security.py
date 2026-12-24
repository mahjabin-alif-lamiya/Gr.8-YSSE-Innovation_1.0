from __future__ import annotations

import hmac
import threading
import time
from collections import defaultdict, deque

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error, InvalidHashError
from fastapi import HTTPException, Request

from . import config
from .db import SessionLocal, User

_hasher = PasswordHasher()
_DUMMY_HASH = _hasher.hash("no such user")  # keeps timing equal for unknown emails
# One Argon2 hash needs 64 MB for a moment. The free server has 512 MB, so a rush of sign-ins must wait in line.
_hashing = threading.Semaphore(2)


def hash_password(password: str) -> str:
    with _hashing:
        return _hasher.hash(password)


def verify_password(stored: str | None, password: str) -> bool:
    try:
        with _hashing:
            return _hasher.verify(stored or _DUMMY_HASH, password) and stored is not None
    except (Argon2Error, InvalidHashError):
        return False


def client_ip(request: Request) -> str:
    key = request.headers.get("x-proxy-key", "")
    if config.PROXY_KEY and hmac.compare_digest(key.encode(), config.PROXY_KEY.encode()):
        # The last entry is the one our own proxy added. Earlier entries can be forged by the client.
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[-1].strip()
        if forwarded:
            return forwarded
    return request.client.host if request.client else "unknown"


class RateLimit:
    # shortcut: counts live in one process, move them to Redis when running more than one worker.
    def __init__(self, limit: int, seconds: int = 60):
        self.limit, self.seconds = limit, seconds
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def __call__(self, request: Request) -> None:
        t, ip = time.monotonic(), client_ip(request)
        if len(self.hits) > 10_000:
            for k in [k for k, q in self.hits.items() if not q or q[-1] < t - self.seconds]:
                del self.hits[k]
        q = self.hits[ip]
        while q and q[0] < t - self.seconds:
            q.popleft()
        if len(q) >= self.limit:
            raise HTTPException(429, {"code": "RATE_LIMITED", "message": "Too many requests. Try again in a minute."},
                                headers={"Retry-After": str(self.seconds)})
        q.append(t)


def require_admin(request: Request) -> User:
    user_id = request.session.get("user_id")
    if user_id:
        with SessionLocal() as db:
            user = db.get(User, user_id)
        if user and user.role == "admin":
            return user
    raise HTTPException(401, {"code": "LOGIN_REQUIRED", "message": "Sign in as an administrator."})
