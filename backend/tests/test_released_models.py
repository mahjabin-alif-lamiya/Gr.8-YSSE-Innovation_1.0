"""Checks the model files in backend/models, the ones that are deployed."""
import json
from pathlib import Path

import pytest

from app.detectors import ARTIFACTS, Engine
from ml.pipeline import CONTRACT

MODELS = Path(__file__).resolve().parent.parent / "models"


@pytest.fixture(scope="module")
def released():
    return Engine(MODELS)


def test_every_released_model_loads(released):
    assert set(released.models) == set(ARTIFACTS)


@pytest.mark.parametrize("message,allowed", CONTRACT)
def test_released_models_keep_the_contract(released, message, allowed):
    assert released.analyze(message)["verdict"] in allowed


def test_metrics_belong_to_the_released_models(released):
    metrics = json.loads((MODELS / "metrics.json").read_text())
    assert metrics["model_version"] == released.version
    assert metrics["systems"]["full_system"]["warned"]["recall"] >= 0.90
