"""Settings come from environment variables, or from backend/.env for local work."""
from __future__ import annotations

import os
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent


def _load_env_file(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text().splitlines():
        key, sep, value = line.partition("=")
        if sep and not key.strip().startswith("#"):
            os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


_load_env_file(BACKEND / ".env")


def _flag(name: str) -> bool:
    return os.getenv(name, "").lower() in {"1", "true", "yes"}


DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BACKEND / 'sentinel.db'}")
if DATABASE_URL.startswith(("postgres://", "postgresql://")):  # hosts hand out this form
    DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL.split("://", 1)[1]
MODELS_DIR = Path(os.getenv("MODELS_DIR", BACKEND / "models"))
BLOCKLIST_FILE = Path(os.getenv("BLOCKLIST_FILE", BACKEND / "data" / "blocklist.txt"))
SESSION_SECRET = os.getenv("SESSION_SECRET", "")
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "").strip().lower()
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")
COOKIE_SECURE = _flag("COOKIE_SECURE")
PROXY_KEY = os.getenv("PROXY_KEY", "")
FEED_URL = os.getenv("FEED_URL", "")  # empty: no outgoing requests at all
FEED_HOURS = 12
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()  # empty: the assistant is off
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "").strip() or "gemini-3.5-flash-lite"
GEMINI_DAILY_LIMIT = int(os.getenv("GEMINI_DAILY_LIMIT", "").strip() or 500)
DB_RETRY_SECONDS = 30
MAX_BODY_BYTES = 64 * 1024
RETENTION_DAYS = 30
INDICATOR_DAYS = 30
