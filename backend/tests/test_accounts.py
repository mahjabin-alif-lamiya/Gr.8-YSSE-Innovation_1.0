"""Ordinary user accounts."""
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect, text

SCAM = "আপনার বিকাশ একাউন্ট বন্ধ হয়ে যাবে। এখনই OTP দিন: bkash-verify.example 01712345678"
GOOD = "correct horse battery"


@pytest.fixture
def email():
    from app.db import new_id
    return f"{new_id()}@example.test"


def register(client, email, password=GOOD):
    return client.post("/api/v1/account/register", json={"email": email, "password": password})


def other_browser(client):
    return TestClient(client.app)  # no `with`: the application is already running


def analyze(client, message=SCAM):
    return client.post("/api/v1/analyze", json={"text": message}).json()


def test_register_signs_in_with_a_safe_cookie(client, email, monkeypatch):
    from app import config
    from app.db import Account, SessionLocal
    monkeypatch.setattr(config, "COOKIE_SECURE", True)
    r = register(client, f"  {email.upper()} ")
    assert r.status_code == 201 and r.json()["email"] == email and set(r.json()) == {"email", "created_at"}
    cookie = r.headers["set-cookie"].lower()
    assert all(x in cookie for x in ("sentinel_account=", "httponly", "samesite=strict", "secure", "max-age=604800"))
    with SessionLocal() as db:
        stored = db.query(Account).filter_by(email=email).one().password_hash
    assert stored.startswith("$argon2") and GOOD not in stored


def test_register_refuses_duplicates_weak_passwords_and_bad_emails(client, email):
    assert register(client, email).status_code == 201
    again = register(client, email.upper())
    assert again.status_code == 409 and again.json()["error"]["code"] == "EMAIL_TAKEN"


@pytest.mark.parametrize("password", ["short", "12345678901", "Password123", "aaaaaaaaaa", "rahima@example.test"])
def test_weak_passwords(client, password):
    r = register(client, "rahima@example.test", password)
    assert r.status_code == 422 and r.json()["error"]["code"] == "WEAK_PASSWORD" and password not in r.text


@pytest.mark.parametrize("bad", ["nobody", "a@b", "a b@example.test", "<x>@example.test", "a@b@example.test"])
def test_bad_emails(client, bad):
    assert register(client, bad).json()["error"]["code"] == "INVALID_INPUT"


def test_long_or_missing_password_is_not_echoed(client, email):
    secret = "s3cret" * 30
    r = register(client, email, secret)
    assert r.status_code == 422 and "s3cret" not in r.text
    assert client.post("/api/v1/account/register", json={"email": email}).status_code == 422


def test_two_registrations_at_once_make_one_account(client, email):
    with ThreadPoolExecutor(4) as pool:
        codes = list(pool.map(lambda _: register(other_browser(client), email).status_code, range(4)))
    assert sorted(codes) == [201, 409, 409, 409]


def test_login_me_logout(client, email):
    register(client, email)
    c = other_browser(client)
    assert c.get("/api/v1/account/me").json()["error"]["code"] == "LOGIN_REQUIRED"
    wrong = c.post("/api/v1/account/login", json={"email": email, "password": "wrong"})
    unknown = c.post("/api/v1/account/login", json={"email": "x" + email, "password": GOOD})
    assert wrong.status_code == unknown.status_code == 401 and wrong.json() == unknown.json()
    assert c.post("/api/v1/account/login", json={"email": email, "password": GOOD}).status_code == 200
    assert c.get("/api/v1/account/me").json()["email"] == email
    stolen = c.cookies["sentinel_account"]
    assert c.post("/api/v1/account/logout").status_code == 204 and "sentinel_account" not in c.cookies
    c.cookies.set("sentinel_account", stolen)
    assert c.get("/api/v1/account/me").status_code == 401  # ended on the server, not only in the browser


def test_login_replaces_a_planted_session(client, email):
    register(client, email)
    before = client.cookies["sentinel_account"]
    client.post("/api/v1/account/login", json={"email": email, "password": GOOD})
    assert client.cookies["sentinel_account"] != before
    c = other_browser(client)
    c.cookies.set("sentinel_account", before)
    assert c.get("/api/v1/account/me").status_code == 401


def test_session_expires_and_only_its_hash_is_stored(client, email):
    from app.accounts import _digest
    from app.db import AccountSession, SessionLocal, now, purge_old
    register(client, email)
    token = client.cookies["sentinel_account"]
    with SessionLocal.begin() as db:
        assert db.get(AccountSession, token) is None
        db.get(AccountSession, _digest(token)).expires_at = now() - timedelta(seconds=1)
    assert client.get("/api/v1/account/me").status_code == 401
    with SessionLocal.begin() as db:
        purge_old(db)
    with SessionLocal() as db:
        assert db.get(AccountSession, _digest(token)) is None


def test_an_account_never_becomes_an_administrator(client, email):
    r = client.post("/api/v1/account/register", json={"email": email, "password": GOOD, "role": "admin", "is_admin": True})
    assert r.status_code == 201
    for url in ("alerts", "stats", "campaigns", "auth/me"):
        assert client.get(f"/api/v1/{url}").status_code == 401
    assert client.patch(f"/api/v1/alerts/{'a' * 32}", json={"decision": "unclear"}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": email, "password": GOOD}).status_code == 401
    client.cookies.set("sentinel_session", client.cookies["sentinel_account"])
    assert client.get("/api/v1/stats").status_code == 401


def test_an_administrator_session_is_not_an_account(admin):
    assert admin.get("/api/v1/account/me").status_code == 401


def test_account_rate_limits(client):
    seen = [client.post("/api/v1/account/login", json={"email": "x", "password": "y"}).status_code for _ in range(6)]
    assert seen == [401] * 5 + [429]
    assert [register(client, "bad").status_code for _ in range(6)] == [422] * 5 + [429]


def test_upgrade_and_rollback_keep_existing_data(client):
    """An older database gains the new tables, and removing them again leaves every old row alone."""
    from app.db import SessionLocal, create_tables, engine
    kept = analyze(client)["id"]
    new = ("saved_checks", "account_sessions", "accounts")

    def rows():
        with SessionLocal() as db:
            return {t: db.scalar(text(f"select count(*) from {t}")) for t in ("analyses", "alerts", "reports", "users", "indicators")}
    before = rows()
    for _ in range(2):
        with engine.begin() as con:  # the rollback in docs/BACKEND.md
            for table in new:
                con.execute(text(f"drop table {table}"))
        assert not set(new) & set(inspect(engine).get_table_names()) and rows() == before
        assert client.post("/api/v1/analyze", json={"text": "Class starts at ten", "save": False}).status_code == 200
        create_tables()
        create_tables()  # starting twice changes nothing
        assert set(new) <= set(inspect(engine).get_table_names()) and rows() == before
    with SessionLocal() as db:
        assert db.scalar(text("select count(*) from analyses where id = :i"), {"i": kept}) == 1
