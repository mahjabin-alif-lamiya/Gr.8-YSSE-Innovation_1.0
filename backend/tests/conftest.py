"""Small models are trained here with the real pipeline on generated text, only to exercise the code.

Nothing from this file is a result: accuracy figures come from the notebook and the real datasets.
"""
import os
import random
import tempfile
from pathlib import Path

TMP = Path(tempfile.mkdtemp(prefix="sentinel-test-"))
os.environ.update(DATABASE_URL=os.getenv("TEST_DATABASE_URL") or f"sqlite:///{TMP / 'test.db'}", FEED_URL="", GEMINI_API_KEY="", GEMINI_MODEL="", GEMINI_DAILY_LIMIT="", MODELS_DIR=str(TMP / "models"),
                  BLOCKLIST_FILE=str(TMP / "blocklist.txt"), SESSION_SECRET="test-only", PROXY_KEY="proxy-test",
                  COOKIE_SECURE="false", ADMIN_EMAIL="admin@example.test", ADMIN_PASSWORD="local-test-value")
(TMP / "blocklist.txt").write_text("https://known-bad-site.com/login\n# comment\n")

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from ml import train

WORDS = {
    1: [["আপনার বিকাশ একাউন্ট", "Your bKash account", "Apnar nagad account", "আপনার কার্ড"],
        ["বন্ধ হয়ে যাবে।", "will be blocked.", "bondho hoye jabe.", "স্থগিত করা হয়েছে।"],
        ["এখনই OTP দিন", "Send your PIN immediately", "ekhoni otp din", "লিংকে ক্লিক করুন"]],
    0: [["Your OTP is 482913.", "আপনার ওটিপি ৫৫২৩৯১।", "Recharge 50 taka", "আজ বিকেলে দেখা হবে", "Class starts at ten"],
        ["Do not share it with anyone.", "কাউকে বলবেন না।", "and get 1GB data", "বাসায় আসবে?", "bring your notebook"],
        ["Thank you", "ধন্যবাদ", "See you soon", "বিস্তারিত জানতে ডায়াল করুন", "ok"]],
}


def make_messages(n: int = 900) -> pd.DataFrame:
    rng = random.Random(0)
    names = ["rahim", "karim", "মিতা", "সুমন", "dhaka", "sylhet", "khulna", "bogura", "রাজশাহী", "feni"]
    rows = []
    for i in range(n):
        label = i % 2
        body = " ".join(rng.choice(p) for p in WORDS[label])
        rows.append((" ".join([*rng.sample(names, rng.randrange(4)), body]), label))
    return pd.DataFrame(rows, columns=["raw", "label"]).assign(source="generated", train_only=False)


def make_links(n: int = 1500) -> pd.DataFrame:
    rng = random.Random(1)
    syl = ["ka", "mo", "ri", "ta", "ben", "sol", "dar", "nu", "vi", "lo"]
    rows = []
    for i in range(n):
        word = "".join(rng.choice(syl) for _ in range(3))
        rows.append((f"http://{word}-verify{rng.randrange(9999)}.xyz/a", 1) if i % 2 else (f"https://www.{word}{rng.choice(syl)}.com", 0))
    return pd.DataFrame(rows, columns=["url", "label"])


@pytest.fixture(scope="session")
def data():
    return train.split(train.clean_messages(make_messages())), train.split(train.clean_links(make_links()))


@pytest.fixture(scope="session")
def models_dir(data):
    msgs, links = data
    text = train.train_text(msgs)
    train.save(TMP / "models", {"text_model": text, "link_model": train.train_links(links),
                                "similarity": train.build_similarity(msgs, text),
                                "anomaly": train.train_anomaly(msgs)}, "test", {})
    return TMP / "models"


@pytest.fixture
def client(models_dir):
    from app import accounts, assistant, history, main
    for route in [*main.app.routes, *accounts.router.routes, *history.router.routes, *assistant.router.routes]:  # each test starts with fresh rate limits
        for dep in getattr(getattr(route, "dependant", None), "dependencies", []):
            if hasattr(dep.call, "hits"):
                dep.call.hits.clear()
    with TestClient(main.app) as c:
        yield c


@pytest.fixture
def admin(client):
    r = client.post("/api/v1/auth/login", json={"email": "admin@example.test", "password": "local-test-value"})
    assert r.status_code == 200
    return client
