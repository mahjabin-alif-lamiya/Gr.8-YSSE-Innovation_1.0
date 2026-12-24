"""Finds messages that belong to one scam campaign.

Scammers send one text to many people and keep changing the link. Two messages match when they share a link address,
or when almost all their words are the same.
"""
from __future__ import annotations

import re
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import config
from .db import Alert, Analysis, now
from .preprocess import Prepared, parse_link, replace_links
from .rules import blockable, is_official

MIN_WORDS = 5       # shorter texts are too common to prove anything
SAME_GROUP = 0.6    # word overlap that groups cases for a person to judge
SAME_TEXT = 0.8     # stricter: at this overlap an earlier decision is applied to a new message
MAX_CASES = 300


def words(masked: str) -> frozenset[str]:
    plain = re.sub(r"<[A-Z]+>", " ", replace_links(masked, " ")).lower()
    return frozenset(w for w in (t.strip(".,;:!?()[]\"'।-") for t in plain.split()) if any(c.isalpha() for c in w))


def overlap(a: frozenset[str], b: frozenset[str]) -> float:
    if len(a) < MIN_WORDS or len(b) < MIN_WORDS:
        return 0.0
    return len(a & b) / len(a | b)


def already_confirmed(db: Session, prep: Prepared) -> bool:
    """True if an administrator called this same text a scam. The newest decision on a matching text wins."""
    mine = words(prep.text)
    # A scammer may copy a real notice and swap the link, so a message with only official links is never matched.
    if len(mine) < MIN_WORDS or (prep.links and all(is_official(x) for x in prep.links)):
        return False
    rows = db.execute(select(Analysis.masked_text, Analysis.link_domain, Alert.decision)
                      .join(Alert, Alert.analysis_id == Analysis.id)
                      .where(Alert.decision.in_(["confirmed_scam", "false_alarm"]),
                             Alert.resolved_at > now() - timedelta(days=config.INDICATOR_DAYS))
                      .order_by(Alert.resolved_at.desc()).limit(MAX_CASES))
    for text, domain, decision in rows:
        if bool(domain) == bool(prep.links) and overlap(mine, words(text)) >= SAME_TEXT:
            return decision == "confirmed_scam"
    return False


def _hosts(analysis: Analysis) -> list[str]:
    links = (parse_link(x["host"]) for x in analysis.detector_output["links"])
    return [x.host for x in links if x and blockable(x)]


def find(db: Session) -> list[dict]:
    """Groups of two or more open cases, largest first."""
    rows = db.execute(select(Alert, Analysis).join(Analysis, Alert.analysis_id == Analysis.id)
                      .where(Alert.status == "open").order_by(Alert.created_at.desc()).limit(MAX_CASES)).all()
    groups: list[dict] = []
    for alert, a in rows:
        bag, hosts = words(a.masked_text), set(_hosts(a))
        hits = [g for g in groups if hosts & g["hosts"] or any(overlap(bag, b) >= SAME_GROUP for b in g["bags"])]
        # One case can join groups that looked separate until now.
        merged = {"rows": [r for g in hits for r in g["rows"]] + [(alert, a)],
                  "hosts": set().union(hosts, *(g["hosts"] for g in hits)),
                  "bags": set().union({bag}, *(g["bags"] for g in hits))}
        groups = [g for g in groups if g not in hits] + [merged]
    out = []
    for g in groups:
        if len(g["rows"]) < 2:
            continue
        times = [alert.created_at for alert, _ in g["rows"]]
        top = max((a for _, a in g["rows"]), key=lambda a: a.score)
        out.append({"alert_ids": [alert.id for alert, _ in g["rows"]], "count": len(g["rows"]),
                    "sample": top.masked_text, "verdict": top.verdict, "score": top.score, "scam_type": top.scam_type,
                    "hosts": sorted(g["hosts"]), "first_seen": min(times), "last_seen": max(times)})
    return sorted(out, key=lambda c: (-c["count"], -c["score"]))
