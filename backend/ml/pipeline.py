"""End-to-end retraining: data, training, evaluation, quality gate, release.

    python -m ml.pipeline --version 1.3.0                 # train and check, change nothing
    python -m ml.pipeline --version 1.3.0 --promote       # replace the live models if every check passes
    python -m ml.pipeline --version 1.3.0 --with-reviews  # also learn from cases an administrator resolved

The approved text model always stays, unless it is replaced on purpose in three steps:

    python -m ml.pipeline --version 1.3.0 --replace-text  # train a candidate in ml/candidates/1.3.0
    python -m ml.compare --old . --models ml/candidates/1.3.0 --out ml/reports/1.3.0
    python -m ml.pipeline --version 1.3.0 --replace-text --promote  # needs a good report about that exact candidate
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from app import config
from app.detectors import ARTIFACTS, Engine, sha256
from ml import train as T
from ml.synthetic import make as synthetic_examples

DATA = Path(__file__).parent / "data"
CANDIDATES, REPORTS = Path(__file__).parent / "candidates", Path(__file__).parent / "reports"
TEXT_FILES = [ARTIFACTS["text_model"], ARTIFACTS["similarity"]]  # the index uses the text model's terms: one pair
FILES = {"bangalabarta": "bangalabarta.zip", "bttc": "bttc.csv", "english": "english.zip", "phiusiil": "phiusiil.zip"}

# A new text model has to hold on both of these sets, which are never used for training.
UNSEEN_SETS = ("financial scams dataset", "genuine Bangla SMS")
TOLERANCE = 0.01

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


def replacement_checks(report: Path, candidate: Path, approved: Path) -> dict[str, bool]:
    """May this candidate text model replace the approved one?

    The validation part comes from the same sources as the training data and missed what went wrong with the 1.2.0
    candidate. So a comparison on unseen data is required, made with exactly these two files.
    """
    try:
        found = json.loads(report.read_text())
        about, sets = found["text_model_sha256"], found["sets"]
    except (OSError, ValueError, KeyError):
        return {f"a comparison report from ml/compare.py exists at {report}": False}
    text = ARTIFACTS["text_model"]
    checks = {"the report is about this candidate": about["new"] == sha256(candidate / text),
              "the report compares with the approved text model": about["old"] == sha256(approved / text)}
    checks |= {f"the report covers the {name}": name in sets for name in UNSEEN_SETS}
    for name in sets.keys() & set(UNSEEN_SETS):
        old, new = sets[name]["old"]["warned"], sets[name]["new"]["warned"]
        if old["recall"] is not None:
            checks[f"{name}: recall {old['recall']} -> {new['recall']}"] = new["recall"] >= old["recall"] - TOLERANCE
        checks[f"{name}: false alarms {old['fpr']} -> {new['fpr']}"] = new["fpr"] <= old["fpr"] + TOLERANCE
    return checks


def passed(checks: dict[str, bool]) -> bool:
    for name, ok in checks.items():
        print("PASS" if ok else "FAIL", name)
    if not all(checks.values()):
        print("Not released: at least one check failed. The live models are unchanged.")
    return all(checks.values())


def release(source: Path, version: str) -> None:
    # The manifest goes last: until it lands, checksums do not match and no half-released model can load.
    for name in (*ARTIFACTS.values(), "metrics.json", "manifest.json"):
        shutil.copy2(source / name, config.MODELS_DIR / name)
    print(f"Released {version}. Restart the API to load it.")


def load_data(with_reviews: bool) -> tuple[dict[str, Path], pd.DataFrame, pd.DataFrame, pd.DataFrame]:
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
    return files, T.drop_near_copies(T.drop_reviewed_labels(msgs, DATA / "label_review.csv")), links, raw_links


def measure(version: str, engine: Engine, models: dict, msgs: pd.DataFrame, links: pd.DataFrame,
            raw_links: pd.DataFrame, new_text: bool) -> dict:
    metrics = {
        "model_version": version, "evaluated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "note": "Released by ml/pipeline.py after its checks passed on the validation set. "
                "The test part has been read before, see docs/TRAINING.md.",
        "text_model_version": version,
        "link_shortcut_check": T.shortcut_check(raw_links),
        "text_model": T.model_report(msgs, T.text_probs(models["text_model"], msgs.x)),
        "link_model": T.model_report(links, T.link_probs(models["link_model"], links)),
        "systems": T.compare_systems(engine, msgs), "unseen_scam_type": T.leave_type_out(msgs) if new_text else None,
        "edit_test": T.edit_test(engine, msgs),
        "handwritten_check": T.handwritten_check(engine, DATA / "handwritten_check.csv")[0],
        "data_sizes": {"synthetic_training_rows": int((msgs.source == "synthetic").sum()),
                       "reviewed_training_rows": int((msgs.source == "reviewed").sum()),
                       "messages": {p: int(n) for p, n in msgs.part.value_counts().items()},
                       "links": {p: int(n) for p, n in links.part.value_counts().items()}},
    }
    if not new_text:  # these describe how the text model was trained, which has not changed
        before = json.loads((config.MODELS_DIR / "metrics.json").read_text())
        metrics["text_model_version"] = before.get("text_model_version", before["model_version"])
        metrics["unseen_scam_type"] = before["unseen_scam_type"]
        metrics["data_sizes"] |= {k: v for k, v in before["data_sizes"].items() if k != "links"}
    return metrics


def run(version: str, promote: bool = False, with_reviews: bool = False, replace_text: bool = False) -> bool:
    live = Engine(config.MODELS_DIR)  # opens only files that match the manifest
    if not {"text_model", "similarity"} <= set(live.models):
        sys.exit(f"The approved text model in {config.MODELS_DIR} is missing or altered. Restore it from git first.")
    candidate = CANDIDATES / version
    if replace_text and promote:  # the reviewed files are released as they are, never a fresh training run
        if not (candidate / "manifest.json").exists():
            print(f"No candidate in {candidate}. Run with --replace-text first, without --promote.")
            return False
        engine = Engine(candidate)
        checks = {f"candidate loads as version {version}": engine.version == version and set(engine.models) == set(ARTIFACTS)}
        checks |= replacement_checks(REPORTS / version / "comparison.json", candidate, config.MODELS_DIR)
        if not passed(checks) or not passed(gate(engine, load_data(False)[1], engine.models, live)):
            return False
        release(candidate, version)
        return True

    files, msgs, links, raw_links = load_data(with_reviews)
    if replace_text:
        text = T.train_text(msgs)
        similar = T.build_similarity(msgs, text)
    else:
        text, similar = live.models["text_model"], live.models["similarity"]
    models = {"text_model": text, "link_model": T.train_links(links), "similarity": similar,
              "anomaly": T.train_anomaly(msgs)}
    with tempfile.TemporaryDirectory() as tmp:
        staging = Path(tmp)
        T.save(staging, models, version, files)
        if not replace_text:  # saving again changes the bytes, so the approved files are copied instead
            manifest = json.loads((staging / "manifest.json").read_text())
            for name in TEXT_FILES:
                shutil.copy2(config.MODELS_DIR / name, staging / name)
                manifest["files"][name] = sha256(staging / name)
            (staging / "manifest.json").write_text(json.dumps(manifest, indent=2))
        engine = Engine(staging)
        if not passed(gate(engine, msgs, models, live)):
            return False
        if not promote and not replace_text:
            print("All checks passed. Add --promote to release. The approved text model stays.")
            return True
        T.save_metrics(staging, measure(version, engine, models, msgs, links, raw_links, replace_text))
        if replace_text:
            shutil.copytree(staging, candidate, dirs_exist_ok=True)
            print(f"Candidate saved in {candidate}. The live models are unchanged. Compare it with ml/compare.py next.")
        else:
            release(staging, version)
    return True


def arguments(argv: list[str] | None = None) -> argparse.Namespace:
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("--version", required=True)
    cli.add_argument("--promote", action="store_true")
    cli.add_argument("--with-reviews", action="store_true")
    text = cli.add_mutually_exclusive_group()
    text.add_argument("--keep-text", action="store_true", help="the default, still accepted for older commands")
    text.add_argument("--replace-text", action="store_true", help="train a new text model, or release a reviewed one")
    a = cli.parse_args(argv)
    if a.replace_text and a.promote and a.with_reviews:
        cli.error("--with-reviews belongs to training the candidate, not to releasing it")
    if Path(a.version).name != a.version or a.version in (".", ".."):
        cli.error("--version must be a plain name such as 1.3.0")
    return a


if __name__ == "__main__":
    a = arguments()
    sys.exit(0 if run(a.version, a.promote, a.with_reviews, a.replace_text) else 1)
