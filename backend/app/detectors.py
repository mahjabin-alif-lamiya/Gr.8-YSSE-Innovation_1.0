"""Runs every detector, combines them with a fixed formula and explains the result.

Each detector may be missing or fail on its own. A missing detector is reported, never read as "safe".
"""
from __future__ import annotations

import hashlib
import json
import logging
import math
import re
from pathlib import Path

import joblib
import numpy as np

from .features import (LETTER_PATTERN, LINK_FEATURES, judged_link, link_features, link_text, message_features,
                       model_text)
from .preprocess import Link, Prepared, prepare
from .rules import check_link, check_message, classify_scam_type, noisy_or, reason, rule_risk

log = logging.getLogger("sentinel.detectors")

ARTIFACTS = {"text_model": "text.joblib", "link_model": "link.joblib",
             "similarity": "similarity.joblib", "anomaly": "anomaly.joblib"}
SIMILARITY_RISK = 0.3      # risk added when a message is close to a known scam
WARNING_FACTOR = 0.6       # applied when the message only warns against sharing a code
LOW, HIGH = 40, 70         # verdict cut-offs on the 0-100 score
CONFLICT_LOW, CONFLICT_HIGH = 0.30, 0.70
OFFICIAL_LINK_RISK = 0.02


class ModelsUnavailable(RuntimeError):
    """No learned model could judge this input, so no verdict may be given."""


def sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-max(-30.0, min(30.0, x))))


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _strength(share: float) -> str:
    return "strong" if share >= 0.25 else "medium" if share >= 0.10 else "weak"


def fuse(p_msg: float | None, p_url: float | None, blocklisted: bool = False) -> float:
    present = [p for p in (p_msg, p_url) if p is not None]
    risk = max(present, default=0.0)
    if p_msg is not None and p_url is not None and p_msg >= 0.5 and p_url >= 0.5:
        risk += 0.5 * (1 - risk) * min(p_msg, p_url)
    return max(risk, 0.95) if blocklisted else risk


class Engine:
    def __init__(self, models_dir: Path):
        self.models: dict[str, dict] = {}
        self.version = "none"
        try:
            manifest = json.loads((models_dir / "manifest.json").read_text())
        except (OSError, ValueError):
            log.warning("No readable manifest in %s: learned models are unavailable", models_dir)
            return
        self.version = manifest.get("model_version", "unknown")
        for name, filename in ARTIFACTS.items():
            path = models_dir / filename
            try:
                # joblib files can run code when loaded, so an altered file is never opened.
                if sha256(path) != manifest["files"][filename]:
                    raise ValueError("checksum does not match manifest.json")
                self.models[name] = joblib.load(path)
            except Exception as exc:
                log.warning("Detector %s unavailable: %s", name, exc)

    # --- learned detectors ---------------------------------------------------------------------------------------
    def text_vector(self, masked: str):
        return self.models["text_model"]["vectorizer"].transform([model_text(masked)])

    def text_risk(self, masked: str) -> float:
        m = self.models["text_model"]
        return sigmoid(m["a"] * float(m["clf"].decision_function(self.text_vector(masked))[0]) + m["b"])

    def text_reasons(self, masked: str) -> tuple[list[dict], list[dict]]:
        """char_wb n-grams never cross a word, so the model's score splits exactly into words."""
        m = self.models["text_model"]
        vec, coef = m["vectorizer"], m["clf"].coef_[0]
        analyze, vocab, idf = vec.build_analyzer(), vec.vocabulary_, vec.idf_
        words = []
        for match in re.finditer(r"\S+", masked):
            w = match.group(0).lower()
            if "<" in w or model_text(w) != w:
                continue
            idx = [vocab[g] for g in analyze(w) if g in vocab]
            words.append((float(sum(coef[i] * idf[i] for i in idx)), match))
        total = sum(abs(c) for c, _ in words) or 1.0
        up = sorted((x for x in words if x[0] > 0), key=lambda x: -x[0])[:6]
        spans = [{"start": x.start(), "end": x.end(), "strength": _strength(c / total)} for c, x in up]
        found: list[dict] = []
        for c, x in up[:3]:
            if x.group(0) not in [r["detail"] for r in found]:
                found.append(reason("WORDING", _strength(c / total), x.group(0), source="text_model"))
        down = min(words, key=lambda x: x[0], default=None)
        if down and down[0] < 0:
            found.append(reason("WORDING", _strength(-down[0] / total), down[1].group(0), "lowers", "text_model"))
        return found, sorted(spans, key=lambda s: s["start"])

    def link_risk(self, link: Link) -> tuple[float, list[dict]]:
        m = self.models["link_model"]
        letters = m["vectorizer"].transform([link_text(link)])
        weights = letters.multiply(m["clf"].coef_[0]).tocoo()
        row = np.array([[*link_features(link), float(weights.sum() + m["clf"].intercept_[0])]])
        contrib = m["booster"].predict(row, pred_contrib=True)[0]  # last value is the base score
        risk = sigmoid(m["a"] * float(contrib.sum()) + m["b"])
        total = float(np.abs(contrib[:-1]).sum()) or 1.0
        order = np.argsort(-np.abs(contrib[:-1]))[:3]

        def detail(i: int) -> str:
            if i < len(LINK_FEATURES):
                return LINK_FEATURES[i]
            # Name the piece of the address that pushed hardest in this direction.
            sign = 1 if contrib[i] > 0 else -1
            best = max(zip(weights.data * sign, weights.col), default=(0, None))
            if "names" not in m:  # building the list takes longer than the rest of the request
                m["names"] = m["vectorizer"].get_feature_names_out()
            piece = m["names"][best[1]].strip("^$") if best[0] > 0 else ""
            return piece or LETTER_PATTERN

        return risk, [reason("LINK_FEATURE", _strength(abs(contrib[i]) / total), detail(int(i)),
                             "raises" if contrib[i] > 0 else "lowers", "link_model") for i in order]

    def similarity(self, masked: str) -> tuple[float, str, bool]:
        m = self.models["similarity"]
        sims = (self.text_vector(masked) @ m["matrix"].T).toarray()[0]
        best = int(sims.argmax())
        return float(sims[best]), m["types"][best], bool(sims[best] >= m["threshold"])

    def unusual(self, prep: Prepared) -> bool:
        m = self.models["anomaly"]
        row = np.array([message_features(prep.text, len(prep.links))])
        return bool(m["forest"].score_samples(row)[0] < m["threshold"])

    # --- full analysis -------------------------------------------------------------------------------------------
    def analyze(self, raw: str, blocklist: frozenset[str] | set[str] = frozenset()) -> dict:
        prep = prepare(raw)
        return self.analyze_prepared(prep, blocklist)

    def analyze_prepared(self, prep: Prepared, blocklist: frozenset[str] | set[str] = frozenset(),
                         confirmed_text: bool = False) -> dict:
        text, links = prep.text, prep.links
        only_link = bool(links) and not re.search(r"\w", re.sub(r"\S*\.\S*", "", text))
        status: dict[str, dict] = {}
        reasons: list[dict] = []
        highlights: list[dict] = []

        def run(name: str, fn):
            """Run one detector. Its failure is recorded and the others carry on."""
            if name not in self.models:
                status[name] = {"name": name, "risk": None, "status": "unavailable"}
                return None
            try:
                value = fn()
            except Exception:
                log.exception("Detector %s failed", name)
                status[name] = {"name": name, "risk": None, "status": "error"}
                return None
            status[name] = {"name": name, "risk": None, "status": "ok"}
            return value

        def skip(name: str) -> None:
            status[name] = {"name": name, "risk": None, "status": "not_applicable"}

        # Message channel
        msg_rules = [] if only_link else check_message(text)
        reasons += msg_rules
        p_rules_msg = rule_risk(msg_rules)
        p_text = None
        scam_type = classify_scam_type(text)
        parts: list[float] = [p_rules_msg] if p_rules_msg is not None else []
        if only_link:
            for name in ("text_model", "similarity", "anomaly"):
                skip(name)
        else:
            p_text = run("text_model", lambda: self.text_risk(text))
            if p_text is not None:
                status["text_model"]["risk"] = round(p_text, 3)
                parts.append(p_text)
                try:
                    found, highlights = self.text_reasons(text)
                    reasons += found
                except Exception:
                    log.exception("Text explanation failed")
            if "text_model" in self.models:
                sim = run("similarity", lambda: self.similarity(text))
            else:
                sim = None
                status["similarity"] = {"name": "similarity", "risk": None, "status": "unavailable"}
            if sim:
                status["similarity"]["risk"] = round(sim[0], 3)
                if sim[2]:
                    parts.append(SIMILARITY_RISK)
                    scam_type = sim[1] if scam_type == "other" else scam_type
                    reasons.append(reason("SIMILAR_TO_KNOWN_SCAM", "medium", sim[1], source="similarity"))
        p_msg = noisy_or(parts) if parts else None
        warns_only = any(r["code"] == "OTP_WARNING" for r in msg_rules) and p_rules_msg is None
        if p_msg is not None and warns_only:
            p_msg *= WARNING_FACTOR

        # Link channel: the riskiest link decides
        link_out, p_urls, p_rules_urls, p_link_models = [], [], [], []
        blocklisted = confirmed_text  # an administrator already called this same text a scam
        if confirmed_text:
            reasons.append(reason("CONFIRMED_CAMPAIGN", "strong", source="threat_feed"))
        for link in links:
            found = check_link(link, text)
            p_rule = rule_risk(found)
            hit = link.registered in blocklist or link.host in blocklist
            if hit:
                blocklisted = True
                found.insert(0, reason("KNOWN_BAD_LINK", "strong", link.host, source="threat_feed"))
            if any(r["code"] == "OFFICIAL_DOMAIN" for r in found):
                p, p_model = OFFICIAL_LINK_RISK, None
            else:
                # Some addresses say nothing about their owner, such as a short link. The model has no opinion on them.
                named = judged_link(link)
                got = run("link_model", lambda: self.link_risk(named)) if named else None
                p_model = got[0] if got else None
                found += got[1] if got else []
                known = [v for v in (p_rule, p_model) if v is not None]
                p = noisy_or(known) if known else None
            reasons += found
            if p is not None:
                p_urls.append(p)
            if p_model is not None:
                p_link_models.append(p_model)
            if p_rule is not None:
                p_rules_urls.append(p_rule)
            link_out.append({"display": link.defanged, "host": link.host, "domain": link.registered,
                             "risk": 0.95 if hit else None if p is None else round(p, 3)})
        p_url = max(p_urls, default=None)
        p_link = max(p_link_models, default=None)
        if p_link is not None:
            status["link_model"] = {"name": "link_model", "risk": round(p_link, 3), "status": "ok"}
        elif "link_model" not in status:
            skip("link_model")

        rules = max((p for p in [p_rules_msg, *p_rules_urls] if p is not None), default=None)
        status["rules"] = {"name": "rules", "risk": None if rules is None else round(rules, 3), "status": "ok"}

        official_only = bool(links) and p_link is None and p_url == OFFICIAL_LINK_RISK
        # Short links and pages anyone can publish: the address cannot be judged, so a person has to look.
        only_unjudged = only_link and not official_only and all(judged_link(x) is None for x in links)
        if p_text is None and p_link is None and not (official_only or only_unjudged or blocklisted):
            raise ModelsUnavailable("No learned model could analyse this input")
        # An official link says nothing about the message around it, so it needs the text model too.
        if official_only and not only_link and p_text is None and not blocklisted:
            raise ModelsUnavailable("No learned model could analyse this input")

        odd = None if only_link else run("anomaly", lambda: self.unusual(prep))
        if odd:
            reasons.append(reason("UNUSUAL_INPUT", "weak", source="anomaly", direction="neutral"))

        score = round(100 * fuse(p_msg, p_url, blocklisted))
        # Only the text model and an official domain can vote "low". Silent rules are no vote, and the link model
        # misses most phishing domains by itself, so its low score is not evidence of safety.
        highs = [p for p in (p_text, p_link, rules) if p is not None]
        lows = [p for p in (p_text, OFFICIAL_LINK_RISK if official_only else None) if p is not None]
        conflict = max(highs, default=0.0) >= CONFLICT_HIGH and min(lows, default=1.0) <= CONFLICT_LOW
        verdict = "high_risk" if score >= HIGH else "suspicious" if score >= LOW else "low_risk"
        # Wording alone is not enough for a red verdict: a scam has to ask for something or give a way to respond.
        wording_only = (verdict == "high_risk" and p_rules_msg is None and not links
                        and not re.search(r"<(?:PHONE|ACCOUNT|EMAIL)>", text))
        if wording_only:
            conflict = True
            reasons.append(reason("NO_REQUEST_FOUND", "medium", direction="lowers"))
        # A lone phone number or a word or two: the text model has nothing to read, whatever number it gives.
        words = sum(any(c.isalpha() for c in w) for w in re.sub(r"<[A-Z]+>", " ", text).split())
        too_short = verdict != "low_risk" and not links and p_rules_msg is None and words < 3
        if too_short:
            reasons = [r for r in reasons if r["code"] != "NO_REQUEST_FOUND"]
            reasons.append(reason("TOO_SHORT", "medium", direction="neutral", source="rules"))
        # An odd message that gives no way to respond is usually an operator offer, not an unknown scam.
        can_respond = bool(links) or p_rules_msg is not None or bool(re.search(r"<(?:PHONE|ACCOUNT|EMAIL)>", text))
        if not blocklisted and (conflict or only_unjudged or too_short or (odd and can_respond and score < LOW)):
            verdict = "needs_review"
        if verdict == "low_risk":
            scam_type = "none"

        advice = advice_for(verdict, reasons, bool(links))
        order = {"strong": 0, "medium": 1, "weak": 2}
        rank = {"threat_feed": 0, "rules": 1, "similarity": 2, "link_model": 3, "text_model": 4, "anomaly": 5}
        reasons.sort(key=lambda r: (r["direction"] != "raises", rank[r["source"]], order[r["strength"]]))
        return {
            "score": score, "verdict": verdict, "scam_type": scam_type, "model_version": self.version,
            "conflict": bool(conflict and not blocklisted), "masked_text": text, "highlights": highlights,
            "detectors": [status[k] for k in ("rules", *ARTIFACTS) if k in status],
            "reasons": reasons, "links": link_out, "advice_code": advice[0], "advice_codes": advice,
        }


def advice_for(verdict: str, reasons: list[dict], has_link: bool) -> list[str]:
    if verdict == "low_risk":
        return ["STAY_CAREFUL"]
    codes = {r["code"] for r in reasons if r["direction"] == "raises"}
    out = []
    if "OTP_REQUEST" in codes:
        out.append("NEVER_SHARE_OTP")
    if has_link:
        out.append("DO_NOT_OPEN_LINK")
    if codes & {"PAYMENT_REQUEST", "PRIZE_LURE", "JOB_LURE"}:
        out.append("DO_NOT_SEND_MONEY")
    out.append("CALL_OFFICIAL_NUMBER")
    return out
