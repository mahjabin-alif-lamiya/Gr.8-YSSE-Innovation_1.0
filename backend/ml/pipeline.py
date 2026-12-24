"""End-to-end retraining: data, training, evaluation, quality gate, release.

    python -m ml.pipeline --version 1.2.0                 # train and check, change nothing
    python -m ml.pipeline --version 1.2.0 --promote       # replace the live models if every check passes
    python -m ml.pipeline --version 1.2.0 --with-reviews  # also learn from cases an administrator resolved
    python -m ml.pipeline --version 1.2.0 --keep-text     # retrain the link and anomaly models only
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd

from app import config
from app.detectors import ARTIFACTS, Engine
from ml import train as T
from ml.synthetic import make as synthetic_examples

DATA = Path(__file__).parent / "data"
FILES = {"bangalabarta": "bangalabarta.zip", "bttc": "bttc.csv", "english": "english.zip", "phiusiil": "phiusiil.zip"}

# Behaviour that must never break, whatever the averages say.
CONTRACT = [
    ("আপনার বিকাশ একাউন্ট বন্ধ হয়ে যাবে। এখনই OTP দিন: bkash-verify.example", {"high_risk"}),
    ("Your OTP is 482913. Do not share it with anyone.", {"low_risk"}),
    ("Apnar passport abedone bhul ache. Songshodhon korun: passport-gov-bd.example", {"high_risk", "needs_review"}),
    ("https://www.bkash.com", {"low_risk"}),
]


def reviewed_cases() -> pd.DataFrame:
    """Messages an administrator decided on. User reports without a decision are never used."""
    from sqlalchemy import select

    from app.db import Alert, Analysis, SessionLocal

    q = (select(Analysis.masked_text, Alert.decision).join(Alert, Alert.analysis_id == Analysis.id)
         .where(Analysis.input_type == "message", Alert.decision.in_(["confirmed_scam", "false_alarm"])))
    with SessionLocal() as db:
        rows = [(t, int(d == "confirmed_scam")) for t, d in db.execute(q)]
    return pd.DataFrame(rows, columns=["raw", "label"]).assign(source="reviewed", train_only=True)


def gate(engine: Engine, msgs: pd.DataFrame, models: dict, live: Engine | None) -> dict[str, bool]:
    """Checked on the validation part, so repeated retraining does not wear out the test part."""
    val = msgs[msgs.part == "val"]
    text = T.scores_of(val.label, T.text_probs(models["text_model"], val.x) >= T.LOW / 100)
    full = T.verdict_report(val.label, T.run_engine(engine, val.raw))["warned"]
    checks = {
        "all four detectors load": set(engine.models) == set(ARTIFACTS),
        f"text recall {text['recall']} >= 0.90": text["recall"] >= 0.90,
        f"system recall {full['recall']} >= 0.92": full["recall"] >= 0.92,
        f"system false alarms {full['fpr']} <= 0.06": full["fpr"] <= 0.06,
    }
    for message, allowed in CONTRACT:
        got = engine.analyze(message)["verdict"]
        checks[f"{message[:32]}... is {got}"] = got in allowed
    # Models from before a change of layout fail inside this code, and a system without its link model raises fewer
    # false alarms, so comparing with it would mislead. ml/compare.py runs each version with its own code.
    probe = live.analyze("Hello, see https://example.net/ today") if live and "text_model" in live.models else None
    if probe and any(d["status"] != "ok" for d in probe["detectors"]):
        print("SKIP comparison with the live models: they do not fit this code. Run ml/compare.py.")
    elif probe:
        old = T.verdict_report(val.label, T.run_engine(live, val.raw))["warned"]
        checks[f"F1 {full['f1']} not worse than live {old['f1']}"] = full["f1"] >= old["f1"] - 0.02
    return checks


def run(version: str, promote: bool, with_reviews: bool, keep_text: bool = False) -> bool:
    files = {k: DATA / "raw" / v for k, v in FILES.items()}
    missing = [str(p) for p in files.values() if not p.exists()]
    if missing:
        sys.exit(f"Missing data, see docs/TRAINING.md: {missing}")
    parts = [*(T.load_messages(files[s], s) for s in ("bangalabarta", "bttc", "english")), synthetic_examples()]
    if with_reviews:
        cases = reviewed_cases()
        print(f"reviewed cases: {len(cases)}")
        parts += [cases] if len(cases) else []
    raw_links = T.load_links(files["phiusiil"])
    msgs, links = T.clean_messages(pd.concat(parts, ignore_index=True)), T.split(T.clean_links(raw_links))
    msgs = T.frozen_split(msgs, DATA / "message_split.csv")
    msgs = T.drop_near_copies(T.drop_reviewed_labels(msgs, DATA / "label_review.csv"))
    if keep_text:  # the similarity index is stored in the text model's own terms, so the two stay together
        text, similar = (joblib.load(config.MODELS_DIR / ARTIFACTS[k]) for k in ("text_model", "similarity"))
    else:
        text = T.train_text(msgs)
        similar = T.build_similarity(msgs, text)
    models = {"text_model": text, "link_model": T.train_links(links), "similarity": similar,
              "anomaly": T.train_anomaly(msgs)}
    with tempfile.TemporaryDirectory() as tmp:
        staging = Path(tmp)
        T.save(staging, models, version, files)
        engine = Engine(staging)
        checks = gate(engine, msgs, models, Engine(config.MODELS_DIR))
        for name, ok in checks.items():
            print("PASS" if ok else "FAIL", name)
        if not all(checks.values()):
            print("Not released: at least one check failed. The live models are unchanged.")
            return False
        if not promote:
            print("All checks passed. Add --promote to release.")
            return True
        metrics = {
            "model_version": version, "evaluated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "note": "Released by ml/pipeline.py after its checks passed on the validation set. "
                    "The test part has been read before, see docs/TRAINING.md.",
            "link_shortcut_check": T.shortcut_check(raw_links),
            "text_model": T.model_report(msgs, T.text_probs(text, msgs.x)),
            "link_model": T.model_report(links, T.link_probs(models["link_model"], links)),
            "systems": T.compare_systems(engine, msgs),
            "unseen_scam_type": None if keep_text else T.leave_type_out(msgs),
            "edit_test": T.edit_test(engine, msgs),
            "handwritten_check": T.handwritten_check(engine, DATA / "handwritten_check.csv")[0],
            "data_sizes": {"synthetic_training_rows": int((msgs.source == "synthetic").sum()),
                           "reviewed_training_rows": int((msgs.source == "reviewed").sum()),
                           "messages": {p: int(n) for p, n in msgs.part.value_counts().items()},
                           "links": {p: int(n) for p, n in links.part.value_counts().items()}},
        }
        if keep_text:  # these describe how the text model was trained, which has not changed
            before = json.loads((config.MODELS_DIR / "metrics.json").read_text())
            metrics["text_model_version"] = before.get("text_model_version", before["model_version"])
            metrics["unseen_scam_type"] = before["unseen_scam_type"]
            metrics["data_sizes"] |= {k: v for k, v in before["data_sizes"].items() if k != "links"}
        T.save_metrics(staging, metrics)
        config.MODELS_DIR.mkdir(parents=True, exist_ok=True)
        # The manifest goes last: until it lands, checksums do not match and no half-released model can load.
        for name in (*ARTIFACTS.values(), "metrics.json", "manifest.json"):
            shutil.copy2(staging / name, config.MODELS_DIR / name)
    print(f"Released {version}. Restart the API to load it.")
    return True


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("--version", required=True)
    cli.add_argument("--promote", action="store_true")
    cli.add_argument("--with-reviews", action="store_true")
    cli.add_argument("--keep-text", action="store_true")
    a = cli.parse_args()
    sys.exit(0 if run(a.version, a.promote, a.with_reviews, a.keep_text) else 1)
