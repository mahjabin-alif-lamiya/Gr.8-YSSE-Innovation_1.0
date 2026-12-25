"""The approved text model may only be replaced on purpose, and only with evidence."""
import json
import shutil
from pathlib import Path

import pytest

from app import config
from app.detectors import ARTIFACTS, Engine, sha256
from ml import pipeline as P

MODELS = Path(__file__).resolve().parent.parent / "models"
TEXT = P.TEXT_FILES


def hashes(folder):
    return {f.name: sha256(f) for f in folder.iterdir()}


@pytest.fixture
def live(models_dir, data, tmp_path, monkeypatch):
    """A live folder with toy models, toy training data and a gate that passes."""
    folder = tmp_path / "live"
    shutil.copytree(models_dir, folder)
    (folder / "metrics.json").write_text(json.dumps({"model_version": "test"}))
    monkeypatch.setattr(config, "MODELS_DIR", folder)
    monkeypatch.setattr(P, "CANDIDATES", tmp_path / "candidates")
    monkeypatch.setattr(P, "REPORTS", tmp_path / "reports")
    msgs, links = data
    monkeypatch.setattr(P, "load_data", lambda with_reviews: ({}, msgs, links, links))
    monkeypatch.setattr(P, "gate", lambda *a: {"gate": True})
    monkeypatch.setattr(P, "measure", lambda version, *a: {"model_version": version})
    return folder


def compared(monkeypatch, live, version, old=(0.90, 0.10), new=(0.90, 0.10), **change):
    def side(x):
        return {"warned": {"recall": x[0], "fpr": x[1]}}

    report = {"text_model_sha256": {"old": sha256(live / TEXT[0]), "new": sha256(P.CANDIDATES / version / TEXT[0])},
              "sets": {n: {"old": side(old), "new": side(new)} for n in P.UNSEEN_SETS}} | change
    monkeypatch.setattr(P, "compare", lambda *a: report)


def test_default_retraining_changes_nothing(live):
    before = hashes(live)
    assert P.run("9.0")
    assert hashes(live) == before and not P.CANDIDATES.exists()


def test_default_promotion_keeps_the_text_model_byte_for_byte(live, monkeypatch):
    monkeypatch.setattr(P.T, "train_text", lambda *a, **k: pytest.fail("a text model was trained"))
    before = hashes(live)
    assert P.run("9.0", promote=True)
    after = hashes(live)
    assert [after[n] for n in TEXT] == [before[n] for n in TEXT]
    released = Engine(live)
    assert released.version == "9.0" and set(released.models) == set(ARTIFACTS)


def test_replacement_trains_a_candidate_away_from_the_live_models(live):
    before = hashes(live)
    assert P.run("9.0", replace_text=True)
    assert hashes(live) == before
    assert set(Engine(P.CANDIDATES / "9.0").models) == set(ARTIFACTS)


def test_replacement_needs_a_candidate(live):
    before = hashes(live)
    assert not P.run("9.0", promote=True, replace_text=True)
    assert hashes(live) == before


def test_a_saved_report_is_never_trusted(live, monkeypatch):
    """A perfect report on disk changes nothing: the comparison runs again."""
    P.run("9.0", replace_text=True)
    before = hashes(live)
    compared(monkeypatch, live, "9.0")
    (P.REPORTS / "9.0").mkdir(parents=True)
    (P.REPORTS / "9.0" / "comparison.json").write_text(json.dumps(P.compare()))
    compared(monkeypatch, live, "9.0", new=(0.50, 0.50))
    assert not P.run("9.0", promote=True, replace_text=True)
    assert hashes(live) == before


@pytest.mark.parametrize("bad", [
    {"new": (0.80, 0.10)}, {"new": (0.90, 0.12)}, {"sets": {}},
    {"text_model_sha256": {"old": "x", "new": "x"}},
])
def test_a_bad_comparison_cannot_replace_anything(live, monkeypatch, bad):
    P.run("9.0", replace_text=True)
    before = hashes(live)
    compared(monkeypatch, live, "9.0", **bad)
    assert not P.run("9.0", promote=True, replace_text=True)
    assert hashes(live) == before


def test_replacement_releases_the_reviewed_files(live, monkeypatch):
    P.run("9.0", replace_text=True)
    compared(monkeypatch, live, "9.0")
    monkeypatch.setattr(P.T, "train_text", lambda *a, **k: pytest.fail("trained again after the review"))
    assert P.run("9.0", promote=True, replace_text=True)
    assert hashes(live) == hashes(P.CANDIDATES / "9.0")


@pytest.mark.parametrize("replace_text", [False, True])
def test_a_failed_gate_changes_nothing(live, monkeypatch, replace_text):
    if replace_text:
        P.run("9.0", replace_text=True)
        compared(monkeypatch, live, "9.0")
    before = hashes(live)
    monkeypatch.setattr(P, "gate", lambda *a: {"gate": False})
    assert not P.run("9.0", promote=True, replace_text=replace_text)
    assert hashes(live) == before


def test_an_altered_approved_text_model_stops_the_run(live):
    (live / TEXT[0]).write_bytes(b"altered")
    with pytest.raises(SystemExit):
        P.run("9.0", promote=True)


@pytest.mark.parametrize("flags", [["--keep-text", "--replace-text"], ["--replace-text", "--promote", "--with-reviews"]])
def test_conflicting_flags_are_rejected(flags):
    with pytest.raises(SystemExit):
        P.arguments(["--version", "9.0", *flags])


def test_flags_default_to_keeping_the_text_model():
    assert not P.arguments(["--version", "9.0", "--promote"]).replace_text
    assert not P.arguments(["--version", "9.0", "--promote", "--keep-text"]).replace_text


def test_the_rejected_1_2_0_text_model_would_be_refused():
    """The real report about it, with the file hashes that reports now carry."""
    candidate = MODELS.parent / "ml" / "candidate-text-1.2.0"
    approved = MODELS.parent / "ml" / "baseline-1.1.0"
    report = json.loads((MODELS.parent / "ml" / "reports" / "1.2.0-candidate" / "comparison.json").read_text())
    report["text_model_sha256"] = {"old": sha256(approved / TEXT[0]), "new": sha256(candidate / TEXT[0])}
    checks = P.replacement_checks(report, candidate, approved)
    assert [k for k, ok in checks.items() if not ok and "false alarms" in k] and not all(checks.values())


def test_released_manifest_matches_its_files():
    manifest = json.loads((MODELS / "manifest.json").read_text())
    assert manifest["files"] == {n: sha256(MODELS / n) for n in ARTIFACTS.values()}
