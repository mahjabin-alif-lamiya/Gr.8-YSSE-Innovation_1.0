import json

import pytest

from app.detectors import Engine, ModelsUnavailable, fuse
from app.preprocess import parse_link, prepare
from app.rules import check_link, check_message
from ml import train


def codes(found, direction="raises"):
    return {r["code"] for r in found if r["direction"] == direction}


def test_masking_removes_personal_numbers():
    p = prepare("OTP 482913, ওটিপি ৫৫৬৬৭৭, call 01712345678, a@b.com, card 4111 1111 1111 1111, http://x.com/01712345678")
    assert not any(s in p.text for s in ("482913", "556677", "01712345678", "4111", "a@b.com"))
    assert {"OTP", "PHONE", "EMAIL", "CARD"} <= set(p.masked_counts)
    assert "01712345678" not in p.links[0].defanged


def test_prepare_never_fetches_submitted_urls(monkeypatch):
    import urllib.request

    def fail(*_args, **_kwargs):
        raise AssertionError("submitted URL was fetched")

    monkeypatch.setattr(urllib.request, "urlopen", fail)
    p = prepare("Please check https://example.com/otp/482913")
    assert p.links and p.links[0].registered == "example.com"
    assert "482913" not in p.text


def test_joiner_kept_in_bangla_and_removed_in_latin():
    assert "\u200d" in prepare("র\u200d্যাব".replace("্", "") + " ক\u200dখ").text
    assert prepare("bk\u200dash").text == "bkash"


@pytest.mark.parametrize("text", ["e.g. this", "Mr.Rahim came", "Tk.500 paid", "version 2.5"])
def test_dotted_words_are_not_links(text):
    assert prepare(text).links == []


def test_otp_notice_is_not_a_request_but_a_fake_warning_does_not_hide_one():
    assert codes(check_message("Your OTP is <OTP>. Do not share it with anyone.")) == set()
    assert "OTP_REQUEST" in codes(check_message("Never share your PIN. Now send your PIN to <PHONE>"))
    assert "OTP_REQUEST" in codes(check_message("এখনই OTP দিন"))


def test_lookalike_letters_do_not_hide_a_request():
    p = prepare("s\u0435nd your \u041eT\u0420 now")
    assert p.text == "send your OTP now" and "OTP_REQUEST" in codes(check_message(p.text))


@pytest.mark.parametrize("url,code", [
    ("mofa-gov-bd.com", "GOV_BD_OUTSIDE_GOV"), ("bkash-verify.example", "BRAND_IN_ADDRESS"),
    ("bk\u0430sh.com", "LOOKALIKE_CHARACTERS"), ("http://103.4.5.6/x", "IP_ADDRESS_LINK"),
    ("bit.ly/abc", "SHORTENED_LINK"), ("http://bkash.com@evil.top", "RISKY_ENDING")])
def test_link_rules(url, code):
    assert code in codes(check_link(parse_link(url)))


@pytest.mark.parametrize("url", ["https://www.bkash.com/pay", "epassport.gov.bd", "https://nagad.com.bd"])
def test_official_domains_raise_nothing(url):
    assert codes(check_link(parse_link(url))) == set()


def test_fusion_matches_the_documented_example():
    assert round(100 * fuse(0.86, 0.78)) in (91, 92)
    assert fuse(0.2, None) == 0.2
    assert fuse(0.1, 0.1, blocklisted=True) == 0.95


def test_missing_detector_values_are_not_treated_as_risk():
    assert fuse(None, None) == 0.0
    assert fuse(None, 0.0) == 0.0


def test_groups_never_cross_parts(data):
    for df in data:
        assert df.groupby("group").part.nunique().max() == 1
        assert set(df.part) == {"train", "calib", "val", "test"}


def test_threshold_respects_the_false_alarm_cap():
    y = [0] * 100 + [1] * 10
    p = [i / 100 for i in range(100)] + [0.99] * 10
    t = train.pick_threshold(y, p, 0.02)
    assert sum(v >= t for v in p[:100]) <= 2


def test_loader_flips_nothing_silently(tmp_path):
    f = tmp_path / "a.csv"
    f.write_text("Label,Text\nSmishing,send otp now please\nNormal,see you at lunch\nPromotional,buy one get one\n")
    assert train.load_messages(f, "bangalabarta").label.tolist() == [1, 0, 0]
    f.write_text("Label,Text\n1,send otp now\n0,see you\n")
    with pytest.raises(ValueError, match="no label column"):
        train.load_messages(f, "bangalabarta")
    f.write_text("URL,label\nhttps://www.good.com,1\nhttp://bad.top/x,0\n")
    assert train.load_links(f).label.tolist() == [0, 1]


def test_altered_model_file_is_not_loaded(models_dir, tmp_path):
    for f in models_dir.iterdir():
        (tmp_path / f.name).write_bytes(f.read_bytes())
    with (tmp_path / "anomaly.joblib").open("ab") as fh:
        fh.write(b"x")
    eng = Engine(tmp_path)
    assert "anomaly" not in eng.models and "text_model" in eng.models
    r = eng.analyze("আপনার বিকাশ একাউন্ট বন্ধ হয়ে যাবে। এখনই OTP দিন")
    assert {"name": "anomaly", "risk": None, "status": "unavailable"} in r["detectors"]


def test_no_models_means_no_verdict(tmp_path):
    with pytest.raises(ModelsUnavailable):
        Engine(tmp_path).analyze("hello there friend")


def test_explanation_adds_up_to_the_model_score(models_dir):
    """Word contributions must be the model's own arithmetic, not decoration."""
    eng = Engine(models_dir)
    m, text = eng.models["text_model"], "your bkash account will be blocked"
    analyze, vocab, idf, coef = (m["vectorizer"].build_analyzer(), m["vectorizer"].vocabulary_,
                                 m["vectorizer"].idf_, m["clf"].coef_[0])
    idx = [vocab[g] for w in text.split() for g in analyze(w) if g in vocab]
    raw = sum(coef[i] * idf[i] for i in idx)
    counts = {i: idx.count(i) for i in idx}
    norm = sum((n * idf[i]) ** 2 for i, n in counts.items()) ** 0.5
    assert raw / norm + m["clf"].intercept_[0] == pytest.approx(m["clf"].decision_function(eng.text_vector(text))[0], abs=1e-3)


def test_manifest_lists_every_file(models_dir):
    assert set(json.loads((models_dir / "manifest.json").read_text())["files"]) == {
        "text.joblib", "link.joblib", "similarity.joblib", "anomaly.joblib"}


def test_name_before_at_sign_is_a_disguise_not_an_email():
    from app.preprocess import prepare
    from app.rules import check_link
    p = prepare("Verify http://www.bkash.com@evil-site.xyz/login or mail me@site.com, http://u:hunter22@evil.com")
    assert [x.host for x in p.links] == ["evil-site.xyz", "evil.com"]
    assert p.text.count("<EMAIL>") == 1 and "hunter22" not in p.text
    assert "DISGUISED_ADDRESS" in {r["code"] for r in check_link(p.links[0])}


# --- 1.2.0: free hosts, Google user pages, transliteration, frozen split ---
def test_free_host_is_judged_by_the_sites_own_name():
    from app.features import judged_link, link_text
    from app.preprocess import parse_link

    assert link_text(judged_link(parse_link("https://bkash-login.weebly.com/a"))) == "^bkash-login.com$"
    assert judged_link(parse_link("https://weebly.com/")) is None
    assert judged_link(parse_link("https://bit.ly/abc")) is None
    assert judged_link(parse_link("https://example.com/")).domain == "example"


@pytest.mark.parametrize("url", ["https://sites.google.com/view/bkash-offer", "https://docs.google.com/forms/d/1", "https://forms.gle/x"])
def test_pages_anyone_can_publish_on_google_are_not_official(url):
    from app.features import judged_link
    from app.preprocess import parse_link
    from app.rules import blockable, check_link, is_official

    link = parse_link(url)
    codes = {r["code"] for r in check_link(link, "")}
    assert not is_official(link) and "OFFICIAL_DOMAIN" not in codes and "BRAND_IN_ADDRESS" not in codes
    assert not blockable(link) and judged_link(link) is None


def test_google_itself_stays_official():
    from app.preprocess import parse_link
    from app.rules import is_official

    assert is_official(parse_link("https://www.google.com/search")) and is_official(parse_link("https://accounts.google.com"))


def test_transliteration_has_no_bangla_left_and_is_repeatable():
    from ml.banglish import transliterate

    text = "আপনার বিকাশ একাউন্ট বন্ধ হয়ে যাবে, ৫০০ টাকা পাঠান"
    out = transliterate(text, 3)
    assert out == transliterate(text, 3)
    assert not any("\u0980" <= c <= "\u09ff" for c in out)


def test_frozen_split_never_moves_a_held_out_message(tmp_path):
    import pandas as pd

    from ml import train as T

    df = pd.DataFrame({"key": ["a", "b", "c", "d"], "group": ["1", "2", "2", "3"], "part": None})
    pd.DataFrame({"key": [T.key_hash("a"), T.key_hash("b")], "part": ["train", "test"]}).to_csv(tmp_path / "s.csv", index=False)
    out = T.frozen_split(df, tmp_path / "s.csv").set_index("key").part.to_dict()
    assert out == {"a": "train", "b": "test", "d": "train"}  # c starts like the held-out b, so it is left out


@pytest.mark.parametrize("url", ["https://sites.google.com/view/bkash-offer", "https://forms.gle/x", "https://bit.ly/abc", "https://weebly.com/"])
def test_a_lone_link_nobody_can_judge_goes_to_review(models_dir, url):
    assert Engine(models_dir).analyze(url)["verdict"] == "needs_review"
