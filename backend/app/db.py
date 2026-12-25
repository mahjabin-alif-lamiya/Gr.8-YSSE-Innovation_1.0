from __future__ import annotations

import logging
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text, UniqueConstraint, create_engine, delete, select, text
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

from . import config
from .preprocess import parse_link
from .rules import blockable

log = logging.getLogger("sentinel.db")


def now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)  # stored as UTC


def new_id() -> str:
    return uuid.uuid4().hex


class Base(DeclarativeBase):
    pass


class Analysis(Base):
    __tablename__ = "analyses"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now, index=True)
    input_type: Mapped[str] = mapped_column(String(10))
    masked_text: Mapped[str] = mapped_column(Text)
    link_domain: Mapped[str | None] = mapped_column(String(255))
    score: Mapped[int]
    verdict: Mapped[str] = mapped_column(String(20), index=True)
    scam_type: Mapped[str] = mapped_column(String(30))
    detector_output: Mapped[dict] = mapped_column(JSON)
    model_version: Mapped[str] = mapped_column(String(50))


class Report(Base):
    __tablename__ = "reports"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    analysis_id: Mapped[str] = mapped_column(ForeignKey("analyses.id", ondelete="CASCADE"), index=True)
    reason: Mapped[str] = mapped_column(String(20))
    comment_masked: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Alert(Base):
    __tablename__ = "alerts"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    analysis_id: Mapped[str] = mapped_column(ForeignKey("analyses.id", ondelete="CASCADE"), unique=True)
    status: Mapped[str] = mapped_column(String(10), default="open", index=True)
    assigned_to: Mapped[str | None] = mapped_column(ForeignKey("users.id"))
    decision: Mapped[str | None] = mapped_column(String(20))
    note: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime)


class Indicator(Base):
    __tablename__ = "indicators"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    type: Mapped[str] = mapped_column(String(10), default="host")
    value: Mapped[str] = mapped_column(String(255), unique=True)
    source: Mapped[str] = mapped_column(String(50))
    first_seen: Mapped[datetime] = mapped_column(DateTime, default=now)
    expires_at: Mapped[datetime] = mapped_column(DateTime, index=True)


CLEARED = "cleared"  # Indicator.source of a host an administrator removed, so the feed does not bring it back


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(10), default="admin")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Account(Base):
    """An ordinary user. Administrators are in `users`, so no value here can grant administrator access."""
    __tablename__ = "accounts"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class AccountSession(Base):
    __tablename__ = "account_sessions"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)  # SHA-256 of the cookie value
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    expires_at: Mapped[datetime] = mapped_column(DateTime, index=True)


class SavedCheck(Base):
    """A private copy of one masked result. It does not depend on the anonymous analysis, and nothing links back to it."""
    __tablename__ = "saved_checks"
    __table_args__ = (UniqueConstraint("account_id", "analysis_id"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"))
    analysis_id: Mapped[str] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(DateTime, index=True)  # when the message was checked
    input_type: Mapped[str] = mapped_column(String(10))
    masked_text: Mapped[str] = mapped_column(Text)
    score: Mapped[int]
    verdict: Mapped[str] = mapped_column(String(20))
    scam_type: Mapped[str] = mapped_column(String(30))
    detector_output: Mapped[dict] = mapped_column(JSON)
    model_version: Mapped[str] = mapped_column(String(50))


class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    user_id: Mapped[str | None] = mapped_column(String(32))
    action: Mapped[str] = mapped_column(String(40))
    target_id: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


POSTGRES = config.DATABASE_URL.startswith("postgresql")
# Supabase's pooler hands each transaction to another connection, where a prepared statement does not exist.
_args = {"connect_timeout": 5, "prepare_threshold": None} if POSTGRES else {}
engine = create_engine(config.DATABASE_URL, pool_pre_ping=True, connect_args=_args)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def create_tables() -> None:
    Base.metadata.create_all(engine)
    if POSTGRES:
        # Supabase serves every table in "public" over HTTP to anyone with the public key. Row level security with no
        # policy closes that door. This service owns the tables, so it is not affected.
        with engine.begin() as con:
            for table in Base.metadata.sorted_tables:
                off = con.scalar(text("select not relrowsecurity from pg_class where oid = to_regclass(:t)"), {"t": table.name})
                if off:
                    con.execute(text(f'alter table "{table.name}" enable row level security'))


def purge_old(db: Session) -> None:
    """Delete masked messages after the retention period, with the cases that depend on them."""
    old = select(Analysis.id).where(Analysis.created_at < now() - timedelta(days=config.RETENTION_DAYS))
    db.execute(delete(Report).where(Report.analysis_id.in_(old)))
    db.execute(delete(Alert).where(Alert.analysis_id.in_(old)))
    db.execute(delete(Analysis).where(Analysis.created_at < now() - timedelta(days=config.RETENTION_DAYS)))
    db.execute(delete(SavedCheck).where(SavedCheck.created_at < now() - timedelta(days=config.RETENTION_DAYS)))
    db.execute(delete(AccountSession).where(AccountSession.expires_at < now()))
    db.execute(delete(Indicator).where(Indicator.expires_at < now()))


def import_feed(db: Session, lines: list[str], source: str) -> int:
    """Add or renew one host per feed line. Shared hosts are skipped, so one bad page cannot block a whole service."""
    hosts = {x.host for line in lines if line.strip() and not line.startswith("#")
             and (x := parse_link(line.strip())) and blockable(x)}
    known = {i.value: i for i in db.scalars(select(Indicator))}
    expires = now() + timedelta(days=config.INDICATOR_DAYS)
    for host in hosts:
        if host in known and known[host].source == CLEARED:
            continue  # an administrator said this one is genuine
        if host in known:
            known[host].expires_at = max(expires, known[host].expires_at)
        else:
            db.add(Indicator(value=host, source=source, expires_at=expires))
    return len(hosts)


def import_blocklist_file(db: Session) -> int:
    if not config.BLOCKLIST_FILE.is_file():
        return 0
    return import_feed(db, config.BLOCKLIST_FILE.read_text(errors="ignore").splitlines(), "file")


def blocked_hosts(db: Session, hosts: list[str]) -> set[str]:
    if not hosts:
        return set()
    return set(db.scalars(select(Indicator.value).where(Indicator.value.in_(hosts), Indicator.expires_at > now(),
                                                       Indicator.source != CLEARED)))
