import pytest
from sqlalchemy.exc import OperationalError

SCAM = "আপনার বিকাশ একাউন্ট বন্ধ হয়ে যাবে। এখনই OTP দিন: bkash-verify.example"
OTP = "Your OTP is 482913. Do not share it with anyone."


def analyze(client, text):
    r = client.post("/api/v1/analyze", json={"text": text})
    assert r.status_code == 200, r.text
    return r.json()


def test_scam_is_high_risk_with_reasons(client):
    r = analyze(client, SCAM)
    assert r["verdict"] == "high_risk" and r["saved"]
    assert {"OTP_REQUEST", "BRAND_IN_ADDRESS"} <= {x["code"] for x in r["reasons"]}
    assert r["links"][0]["display"] == "bkash-verify[.]example"
    assert r["advice_code"] == "NEVER_SHARE_OTP"
    assert all(0 <= h["start"] < h["end"] <= len(r["masked_text"]) for h in r["highlights"])


def test_genuine_otp_is_low_risk_and_never_stored(client):
    from app.db import Analysis, SessionLocal
    r = analyze(client, OTP)
    assert r["verdict"] == "low_risk"
    with SessionLocal() as db:
        assert "482913" not in str(vars(db.get(Analysis, r["id"])))


def test_validation_errors_do_not_echo_sensitive_input(client):
    secret = "OTP-482913-secret"
    r = client.post("/api/v1/analyze", json={"text": 123, "password": secret})
    assert r.status_code == 422
    assert secret not in r.text


def test_fake_gov_address(client):
    r = analyze(client, "Apnar passport abedone bhul ache. Songshodhon korun: passport-gov-bd.example")
    assert r["verdict"] in ("high_risk", "needs_review", "suspicious")
    assert "GOV_BD_OUTSIDE_GOV" in {x["code"] for x in r["reasons"]}


def test_official_link_in_a_suspicious_message_needs_review(client):
    r = analyze(client, "Your bKash account will be blocked. Send your PIN immediately https://www.bkash.com")
    assert r["verdict"] == "needs_review" and r["conflict"]


def test_known_bad_link(client):
    r = analyze(client, "http://known-bad-site.com/other")
    assert r["score"] >= 95 and r["verdict"] == "high_risk"


def test_short_link_alone_cannot_be_judged(client):
    assert analyze(client, "https://bit.ly/abc")["verdict"] == "needs_review"


def test_risky_wording_without_any_request_goes_to_a_person(client, monkeypatch):
    monkeypatch.setattr(client.app.state.engine, "text_risk", lambda _: 0.95)
    r = analyze(client, "Dear customer, your card was used at the shop")
    assert r["verdict"] == "needs_review" and "NO_REQUEST_FOUND" in {x["code"] for x in r["reasons"]}
    assert analyze(client, "Dear customer, call 01712345678")["verdict"] == "high_risk"


def test_official_link_alone(client):
    assert analyze(client, "https://www.bkash.com")["verdict"] == "low_risk"


@pytest.mark.parametrize("text", ["", "   ", "😀😀", "a" * 5001, " ".join(f"site{i}.com" for i in range(11))])
def test_bad_input_gets_a_clear_message(client, text):
    r = client.post("/api/v1/analyze", json={"text": text})
    assert r.status_code == 422 and r.json()["error"]["message"]
    assert len(r.text) < 300


def test_one_detector_failing_is_reported(client, monkeypatch):
    def boom(*_):
        raise RuntimeError("broken")
    monkeypatch.setattr(client.app.state.engine, "similarity", boom)
    r = analyze(client, SCAM)
    assert {"name": "similarity", "risk": None, "status": "error"} in r["detectors"]


def test_no_models_returns_an_error_not_low_risk(client, monkeypatch):
    monkeypatch.setattr(client.app.state.engine, "models", {})
    r = client.post("/api/v1/analyze", json={"text": OTP})
    assert r.status_code == 503 and r.json()["error"]["code"] == "MODELS_UNAVAILABLE"
    assert client.get("/health").json()["status"] == "degraded"


def test_database_down_still_answers(client, monkeypatch):
    from app import main

    class Down:
        def __call__(self):
            raise OperationalError("x", {}, Exception())
        begin = __call__
    monkeypatch.setattr(main, "SessionLocal", Down())
    r = analyze(client, SCAM)
    assert r["saved"] is False and r["id"] is None and r["verdict"] == "high_risk"
    assert {"name": "threat_feed", "risk": None, "status": "unavailable"} in r["detectors"]


def test_admin_routes_need_a_login(client):
    for method, url in (("get", "/api/v1/alerts"), ("get", "/api/v1/stats"), ("get", "/api/v1/auth/me")):
        assert getattr(client, method)(url).status_code == 401
    assert client.patch("/api/v1/alerts/x", json={"decision": "unclear"}).status_code == 401
    bad = client.post("/api/v1/auth/login", json={"email": "admin@example.test", "password": "wrong"})
    assert bad.status_code == 401


def test_report_to_resolution(admin):
    low = analyze(admin, OTP)
    r = admin.post("/api/v1/reports", json={"analysis_id": low["id"], "reason": "missed_scam", "comment": "call 01712345678"})
    assert r.status_code == 201
    case = next(a for a in admin.get("/api/v1/alerts").json() if a["analysis"]["id"] == low["id"])
    assert case["report_count"] == 1
    assert case["reports"][0]["reason"] == "missed_scam" and case["reports"][0]["comment"] == "call <PHONE>"
    done = admin.patch(f"/api/v1/alerts/{case['id']}", json={"decision": "false_alarm", "note": "real OTP"}).json()
    assert done["status"] == "resolved" and done["decision"] == "false_alarm"
    assert case["id"] not in [a["id"] for a in admin.get("/api/v1/alerts").json()]
    stats = admin.get("/api/v1/stats").json()
    assert stats["total"] == sum(stats["by_verdict"].values()) > 0 and stats["by_day"]
    admin.post("/api/v1/auth/logout")
    assert admin.get("/api/v1/stats").status_code == 401


def test_report_comment_is_masked_before_persistence(admin):
    from app.db import Report, SessionLocal

    analysis = analyze(admin, OTP)
    comment = "Call 01712345678 or email victim@example.com; OTP 482913"
    r = admin.post("/api/v1/reports", json={"analysis_id": analysis["id"], "reason": "scam", "comment": comment})
    assert r.status_code == 201
    with SessionLocal() as db:
        saved = db.get(Report, r.json()["id"])
        assert saved is not None
        assert all(value not in saved.comment_masked for value in ("01712345678", "victim@example.com", "482913"))


def test_conflicts_come_first(admin):
    analyze(admin, "Your bKash account will be blocked. Send your PIN immediately https://www.bkash.com")
    analyze(admin, SCAM)
    verdicts = [a["analysis"]["verdict"] for a in admin.get("/api/v1/alerts").json()]
    assert verdicts == sorted(verdicts, key=lambda v: v != "needs_review")


def test_report_for_unknown_analysis(client):
    assert client.post("/api/v1/reports", json={"analysis_id": "nope", "reason": "scam"}).status_code == 404


def test_metrics_missing(client):
    assert client.get("/api/v1/metrics").json()["error"]["code"] == "METRICS_MISSING"


def test_rate_limit(client):
    seen = [client.post("/api/v1/auth/login", json={"email": "x", "password": "y"}).status_code for _ in range(6)]
    assert seen[-1] == 429


def test_old_messages_are_deleted(client):
    from datetime import timedelta

    from app.db import Alert, Analysis, SessionLocal, now, purge_old
    r = analyze(client, SCAM)
    with SessionLocal.begin() as db:
        db.get(Analysis, r["id"]).created_at = now() - timedelta(days=31)
    with SessionLocal.begin() as db:
        purge_old(db)
    with SessionLocal() as db:
        assert db.get(Analysis, r["id"]) is None
        assert db.query(Alert).filter_by(analysis_id=r["id"]).count() == 0


def _case_for(admin, analysis_id):
    return next(a for a in admin.get("/api/v1/alerts?limit=100").json() if a["analysis"]["id"] == analysis_id)


def test_admin_decision_updates_the_threat_list(admin):
    text = "Your nagad account will be blocked. Send your PIN immediately http://fresh-trick-site.com/a"
    case = _case_for(admin, analyze(admin, text)["id"])
    admin.patch(f"/api/v1/alerts/{case['id']}", json={"decision": "confirmed_scam"})
    later = analyze(admin, "http://fresh-trick-site.com/b")
    assert "KNOWN_BAD_LINK" in {r["code"] for r in later["reasons"]}
    case = _case_for(admin, later["id"])
    admin.patch(f"/api/v1/alerts/{case['id']}", json={"decision": "false_alarm"})
    assert "KNOWN_BAD_LINK" not in {r["code"] for r in analyze(admin, "http://fresh-trick-site.com/c")["reasons"]}


def test_practice_runs_are_not_saved(admin):
    before = admin.get("/api/v1/stats").json()["total"]
    r = admin.post("/api/v1/analyze", json={"text": SCAM, "save": False}).json()
    assert r["saved"] is False and admin.get("/api/v1/stats").json()["total"] == before


def test_feed_skips_shared_hosts(client):
    from sqlalchemy import select

    from app.db import Indicator, SessionLocal, import_feed
    lines = ["https://docs.google.com/forms/x", "https://bit.ly/x", "https://t.me/x", "https://weebly.com",
             "https://evil-page.weebly.com/login", "# note", ""]
    with SessionLocal.begin() as db:
        assert import_feed(db, lines, "feed") == 1
    with SessionLocal() as db:
        assert "evil-page.weebly.com" in set(db.scalars(select(Indicator.value)))


def test_large_body_is_refused(client):
    r = client.post("/api/v1/analyze", content=b"x" * 70_000, headers={"content-type": "application/json"})
    assert r.status_code == 413
    assert client.get("/health").headers["x-request-id"]


def test_only_decided_cases_reach_training(admin):
    from ml.pipeline import reviewed_cases
    before = len(reviewed_cases())
    a = analyze(admin, "Your bkash account will be blocked. Send your PIN immediately karim 99")
    assert len(reviewed_cases()) == before
    admin.patch(f"/api/v1/alerts/{_case_for(admin, a['id'])['id']}", json={"decision": "confirmed_scam"})
    assert len(reviewed_cases()) == before + 1


def test_forwarded_ip_needs_the_proxy_key(client):
    def login(ip, **extra):
        return client.post("/api/v1/auth/login", json={"email": "x", "password": "y"},
                           headers={"x-forwarded-for": ip, **extra}).status_code
    assert [login(f"10.0.0.{i}") for i in range(6)][-1] == 429, "a forged IP must not reset the limit"
    assert login("10.1.1.1", **{"x-proxy-key": "proxy-test"}) == 401


def test_control_characters_never_break_saving(admin):
    r = analyze(admin, SCAM.replace(" ", " \x00\x07", 1))
    assert r["saved"] and "\x00" not in r["masked_text"] and "\x07" not in r["masked_text"]
    assert admin.post("/api/v1/reports", json={"analysis_id": r["id"], "reason": "scam", "comment": "a\x00b"}).status_code == 201
    assert admin.post("/api/v1/reports", json={"analysis_id": "\x00", "reason": "scam"}).status_code == 404
    assert admin.post("/api/v1/auth/login", json={"email": "a\x00", "password": "b"}).status_code == 401
    done = admin.patch(f"/api/v1/alerts/{_case_for(admin, r['id'])['id']}", json={"decision": "unclear", "note": "x\x00y"})
    assert done.status_code == 200 and done.json()["note"] == "xy"


def test_bad_queries_and_addresses_get_the_common_error(admin):
    for url, status in (("/api/v1/alerts?offset=99999999999999999999", 422), ("/api/v1/alerts?status=%00", 422),
                        ("/api/v1/alerts?offset=-1", 422), ("/nope", 404), ("/api/v1/analyze", 405)):
        r = admin.get(url)
        assert r.status_code == status and set(r.json()["error"]) == {"code", "message"}


def test_new_report_reopens_a_resolved_case(admin):
    r = analyze(admin, SCAM)
    case = _case_for(admin, r["id"])
    admin.patch(f"/api/v1/alerts/{case['id']}", json={"decision": "false_alarm"})
    admin.post("/api/v1/reports", json={"analysis_id": r["id"], "reason": "scam"})
    again = _case_for(admin, r["id"])
    assert again["status"] == "open" and again["decision"] == "false_alarm"


def test_feed_does_not_undo_an_administrator(admin):
    from app.db import SessionLocal, import_feed
    site = "https://cleared-by-hand.com/x"
    with SessionLocal.begin() as db:
        import_feed(db, [site], "feed")
    before = admin.get("/api/v1/stats").json()["blocklist_size"]
    r = analyze(admin, site)
    assert "KNOWN_BAD_LINK" in {x["code"] for x in r["reasons"]}
    admin.patch(f"/api/v1/alerts/{_case_for(admin, r['id'])['id']}", json={"decision": "false_alarm"})
    with SessionLocal.begin() as db:
        import_feed(db, [site], "feed")
    assert "KNOWN_BAD_LINK" not in {x["code"] for x in analyze(admin, site)["reasons"]}
    assert admin.get("/api/v1/stats").json()["blocklist_size"] == before - 1


def test_changed_admin_password_takes_effect(client, monkeypatch):
    from app import config, main
    monkeypatch.setattr(config, "ADMIN_PASSWORD", "another-test-value")
    assert main._prepare_database()
    ok = client.post("/api/v1/auth/login", json={"email": "admin@example.test", "password": "another-test-value"})
    monkeypatch.undo()
    assert main._prepare_database() and ok.status_code == 200


def test_tables_appear_once_a_late_database_is_back(models_dir, monkeypatch):
    import time

    from fastapi.testclient import TestClient

    from app import config, main
    real, calls = main._prepare_database, []
    monkeypatch.setattr(config, "DB_RETRY_SECONDS", 0.01)
    monkeypatch.setattr(main, "_prepare_database", lambda: calls.append(1) or (len(calls) > 2 and real()))
    with TestClient(main.app):
        time.sleep(0.5)
    assert len(calls) == 3


def test_postgres_tables_are_closed_to_the_public_api(client):
    import pytest
    from sqlalchemy import text

    from app.db import POSTGRES, SessionLocal
    if not POSTGRES:
        pytest.skip("PostgreSQL only")
    with SessionLocal() as db:
        open_tables = db.scalars(text("select relname from pg_class where relkind = 'r' and not relrowsecurity "
                                      "and relnamespace = 'public'::regnamespace")).all()
    assert open_tables == []


WAVE = "Dear customer your nagad wallet verification failed today, complete it now or lose access http://{}.com/a"


def _codes(r):
    return {x["code"] for x in r["reasons"]}


def test_campaign_from_grouping_to_protecting_the_next_person(admin):
    ids = [analyze(admin, WAVE.format(h))["id"] for h in ("wave-one-site", "wave-two-site", "wave-three-site")]
    group = next(c for c in admin.get("/api/v1/campaigns").json() if "wave-one-site.com" in c["hosts"])
    assert group["count"] == 3 and len(group["hosts"]) == 3
    r = admin.post("/api/v1/campaigns/resolve", json={"alert_ids": group["alert_ids"], "decision": "confirmed_scam"})
    assert r.json() == {"resolved": 3}
    assert not {c for c in ids} & {a["analysis"]["id"] for a in admin.get("/api/v1/alerts?limit=100").json()}
    # Same text with an address nobody has seen
    after = analyze(admin, WAVE.format("wave-never-seen"))
    assert after["verdict"] == "high_risk" and "CONFIRMED_CAMPAIGN" in _codes(after)
    # The real company's link with the copied text is not dragged in
    assert "CONFIRMED_CAMPAIGN" not in _codes(analyze(admin, WAVE.format("wave").replace("wave.com", "www.nagad.com.bd")))
    # The newest decision wins
    case = _case_for(admin, after["id"])
    admin.patch(f"/api/v1/alerts/{case['id']}", json={"decision": "false_alarm"})
    assert "CONFIRMED_CAMPAIGN" not in _codes(analyze(admin, WAVE.format("wave-later-site")))


def test_unrelated_messages_are_not_one_campaign(admin):
    a = analyze(admin, "Your bkash account will be blocked. Send your PIN immediately to rahim http://first-unrelated.com")["id"]
    b = analyze(admin, "আপনি লটারি জিতেছেন, পুরস্কার নিতে এখনই ওটিপি দিন আর ফি জমা দিন http://second-unrelated.com")["id"]
    assert a and b
    for c in admin.get("/api/v1/campaigns").json():
        assert not {"first-unrelated.com", "second-unrelated.com"} <= set(c["hosts"])


def test_campaigns_need_a_login_and_real_ids(client):
    assert client.get("/api/v1/campaigns").status_code == 401
    assert client.post("/api/v1/campaigns/resolve", json={"alert_ids": ["0" * 32], "decision": "unclear"}).status_code == 401


def test_a_scam_the_models_miss_is_caught_after_one_decision(admin):
    text = "ভাই আমি {} বলছি, আগের নাম্বারটা হারিয়ে গেছে, এখন থেকে এই নাম্বারে কথা বলবেন, একটু পরে কল দিচ্ছি"
    first = analyze(admin, text.format("রাসেল"))
    assert first["verdict"] != "high_risk"
    admin.post("/api/v1/reports", json={"analysis_id": first["id"], "reason": "scam"})
    case = _case_for(admin, first["id"])
    admin.patch(f"/api/v1/alerts/{case['id']}", json={"decision": "confirmed_scam"})
    after = analyze(admin, text.format("করিম"))
    assert after["verdict"] == "high_risk" and "CONFIRMED_CAMPAIGN" in _codes(after)
