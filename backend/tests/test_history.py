"""Private history of a signed-in user."""
from datetime import timedelta

from test_accounts import analyze, email, other_browser, register  # noqa: F401 (email is a fixture)


def save(client, analysis_id):
    return client.post("/api/v1/history", json={"analysis_id": analysis_id})


def test_history_save_list_view_delete(client, email):
    guest = analyze(client)
    assert guest["saved"] and save(client, guest["id"]).status_code == 401  # a guest gets a result but no history
    register(client, email)
    assert client.get("/api/v1/history").json() == {"total": 0, "items": []}  # nothing is linked by itself
    first = save(client, guest["id"])
    again = save(client, guest["id"])
    assert first.status_code == 201 and again.status_code == 200 and first.json() == again.json()
    page = client.get("/api/v1/history").json()
    assert page["total"] == 1 and page["items"][0]["id"] == first.json()["id"]
    record = client.get(f"/api/v1/history/{first.json()['id']}").json()
    for key in ("masked_text", "score", "verdict", "scam_type", "model_version", "conflict", "highlights", "detectors",
                "reasons", "links", "advice_code", "advice_codes"):
        assert record[key] == guest[key], key
    assert "01712345678" not in str(record)
    assert client.delete(f"/api/v1/history/{record['id']}").status_code == 204
    assert client.delete(f"/api/v1/history/{record['id']}").status_code == 404
    assert client.get("/api/v1/history").json()["total"] == 0


def test_history_pages(client, email):
    register(client, email)
    ids = [save(client, analyze(client, f"Class starts at ten in room {w}")["id"]).json()["id"] for w in ("a", "b", "c")]
    assert [x["id"] for x in client.get("/api/v1/history?limit=2").json()["items"]] == ids[:0:-1]
    assert [x["id"] for x in client.get("/api/v1/history?limit=2&offset=2").json()["items"]] == ids[:1]
    assert client.get("/api/v1/history?limit=101").status_code == 422
    assert client.get("/api/v1/history/not-an-id").status_code == 422


def test_nobody_reaches_another_accounts_history(client, email):
    register(client, email)
    mine = save(client, analyze(client)["id"]).json()["id"]
    c = other_browser(client)
    register(c, "x" + email)
    missing = c.get(f"/api/v1/history/{'0' * 32}")
    for r in (c.get(f"/api/v1/history/{mine}"), c.delete(f"/api/v1/history/{mine}")):
        assert r.status_code == 404 and r.json() == missing.json()
    assert c.get("/api/v1/history").json()["total"] == 0
    guest = other_browser(client)
    assert guest.get(f"/api/v1/history/{mine}").status_code == guest.delete(f"/api/v1/history/{mine}").status_code == 401
    assert client.get(f"/api/v1/history/{mine}").status_code == 200


def test_saving_needs_a_real_analysis(client, email):
    register(client, email)
    assert save(client, "0" * 32).status_code == 404 and save(client, "' or 1=1 --").status_code == 422


def test_history_follows_the_retention_period(client, email):
    from app.db import SavedCheck, SessionLocal, now, purge_old
    register(client, email)
    rid = save(client, analyze(client)["id"]).json()["id"]
    with SessionLocal.begin() as db:
        db.get(SavedCheck, rid).created_at = now() - timedelta(days=31)
    assert client.get(f"/api/v1/history/{rid}").status_code == 404 and client.get("/api/v1/history").json()["total"] == 0
    with SessionLocal.begin() as db:
        purge_old(db)
    with SessionLocal() as db:
        assert db.get(SavedCheck, rid) is None


def test_admin_never_sees_who_saved_what(admin, email):
    a = analyze(admin)
    before = admin.get("/api/v1/stats").json()
    register(admin, email)
    rid = save(admin, a["id"]).json()["id"]
    assert admin.get("/api/v1/stats").json() == before
    seen = admin.get("/api/v1/alerts?status=all&limit=100").text + admin.get("/api/v1/campaigns").text
    assert email not in seen and rid not in seen


def test_an_administrator_session_opens_no_history(admin):
    assert admin.get("/api/v1/history").status_code == 401
