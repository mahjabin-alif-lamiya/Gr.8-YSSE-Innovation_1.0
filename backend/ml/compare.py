"""Old system against new system on the same data. Run once per release, after every choice has been made.

    git worktree add /tmp/old 7b5f091                      # the code and models of the old version
    python -m ml.compare --old /tmp/old/backend --out ml/reports/1.2.0

Each side runs in its own process with its own code, rules and models, so the whole system is compared.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer

DATA = Path(__file__).parent / "data"
RAW = DATA / "raw"
# The unseen sets a new text model is judged on. A different file would make the comparison meaningless.
SEALED = {"financial_scams": "58ec802e4de8768643e3be0badbaedb3ae5017a273e8f3898e72f6a29cbc96ad",
          "bangla_ham": "1234921d08380ce9aa0ccf411777cb85948c28fbaceb26ec8a7201a00d4a788d"}
HOSTS = ("web.app", "github.io", "weebly.com", "blogspot.com", "netlify.app", "vercel.app", "pages.dev", "r2.dev")

# Runs inside either version, so it may only use what both have.
_SIDE = """
import json, sys, time
sys.path.insert(0, ".")
from pathlib import Path
from app.detectors import Engine, ModelsUnavailable
engine, out = Engine(Path(sys.argv[3])), []
engine.analyze("warm up http://example.com")
for text in json.load(open(sys.argv[1])):
    start = time.perf_counter()
    try:
        r = engine.analyze(text)
        row = [r["score"], r["verdict"]]
    except ModelsUnavailable:
        row = [0, "no_result"]
    out.append([*row, 1000 * (time.perf_counter() - start)])
json.dump(out, open(sys.argv[2], "w"))
"""


def run_side(backend: Path, models: Path, texts: list[str]) -> pd.DataFrame:
    with tempfile.TemporaryDirectory() as tmp:
        src, dst = Path(tmp) / "in.json", Path(tmp) / "out.json"
        src.write_text(json.dumps(texts))
        subprocess.run([sys.executable, "-c", _SIDE, str(src), str(dst), str(models)], cwd=backend, check=True)
        return pd.DataFrame(json.loads(dst.read_text()), columns=["score", "verdict", "ms"])


def message_sets(dropped: dict) -> pd.DataFrame:
    """Every message set, one row per message, without copies of messages we already had."""
    from ml import train as T
    from ml.banglish import transliterate
    from ml.pipeline import FILES

    known = T.clean_messages(pd.concat([T.load_messages(RAW / FILES[s], s) for s in ("bangalabarta", "bttc", "english")],
                                       ignore_index=True))
    parts = pd.read_csv(DATA / "message_split.csv", index_col="key").part
    known["part"] = known.key.map(T.key_hash).map(parts)
    test = known[known.part == "test"]
    sets = [test.assign(set="old test part")[["set", "raw", "label", "masked"]]]
    bangla = test[test.masked.map(T.language) == "bn"]
    sets.append(pd.DataFrame({"set": "transliterated Banglish (machine-made)", "raw": bangla.raw.map(lambda t: transliterate(t, 1)),
                              "label": bangla.label, "masked": bangla.masked.map(lambda t: transliterate(t, 1))}))
    # (file, name of the set, label words). A word mapped to None is dropped: spam is not the same as a scam.
    outside = [("financial_scams", "financial scams dataset", {"scam": 1, "ham": 0}),
               ("bangla_ham", "genuine Bangla SMS", {"ham": 0, "legitimate": 0, "spam": None}),
               ("team_messages", "team messages", {"scam": 1, "legitimate": 0})]
    for stem, name, labels in outside:
        path = next(iter(sorted([*RAW.glob(f"{stem}.*"), *DATA.glob(f"{stem}.csv")])), None)
        if path is None:
            print(f"skipped, no file: {name}")
            continue
        if stem in SEALED and T.file_hash(path) != SEALED[stem]:
            sys.exit(f"{path} is not the published file")
        T.LABELS[stem] = labels
        new = T.clean_messages(T.load_messages(path, stem))
        # Anything nearly identical to a message we already had would test memory, not judgement.
        both = pd.concat([known.assign(part="known"), new.assign(part="new")], ignore_index=True)
        vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), min_df=2, max_features=60_000, dtype=np.float32)
        X = vec.fit_transform(both.x)
        n = len(known)
        closest = np.asarray((X[n:] @ X[:n].T).max(axis=1).todense()).ravel()
        copies = new.key.isin(known.key).to_numpy() | (closest >= T.NEAR_COPY)
        dropped[name] = {"messages": len(new), "removed_as_copies": int(copies.sum())}
        print(name, dropped[name])
        sets.append(new[~copies].assign(set=name)[["set", "raw", "label", "masked"]])
    out = pd.concat(sets, ignore_index=True)
    out["lang"] = np.where(out.set.str.startswith("transliterated"), "banglish", out.masked.map(T.language))
    return out


def link_sets() -> pd.DataFrame:
    """Whole links, as a person would paste them."""
    from app.preprocess import parse_link
    from ml import train as T
    from ml.pipeline import FILES

    raw = T.load_links(RAW / FILES["phiusiil"])
    raw["registered"] = [getattr(parse_link(u.strip()), "registered", None) for u in raw.url]
    domains = T.split(T.clean_links(raw[["url", "label"]]))
    test = set(domains[domains.part == "test"].group)
    held = raw[raw.registered.isin(test)].drop_duplicates("registered")
    rows = [held.groupby("label").sample(2000, random_state=T.SEED).assign(set="PhiUSIIL test domains")]
    fresh = [u.strip() for u in (RAW / "openphish_20261225.txt").read_text().splitlines() if u.strip()]
    seen = {u.strip() for u in (RAW / "openphish_20261224.txt").read_text().splitlines()}
    hosts = {parse_link(u).host for u in seen if parse_link(u)}
    fresh = [(u, x) for u in dict.fromkeys(fresh) if u not in seen and (x := parse_link(u)) and x.host not in hosts]
    rows.append(pd.DataFrame({"url": [u for u, _ in fresh], "label": 1, "set": "OpenPhish, 25 December"}))
    trained = set(domains[domains.part == "train"].group)
    new = [u for u, x in fresh if x.registered not in trained and x.registered not in set(raw.registered)]
    rows.append(pd.DataFrame({"url": new, "label": 1, "set": "OpenPhish, domains never seen before"}))
    # The names of ordinary sites placed on free hosts. Made up, to see whether a whole platform is called dangerous.
    names = held[held.label == 0].sample(200, random_state=T.SEED).url.map(lambda u: parse_link(u.strip()).domain)
    rows.append(pd.DataFrame({"url": [f"https://{n}.{h}/" for n in names if n.isascii() for h in HOSTS], "label": 0,
                              "set": "ordinary names on free hosts (made up)"}))
    return pd.concat(rows, ignore_index=True).rename(columns={"url": "raw"})[["set", "raw", "label"]]


def report(df: pd.DataFrame) -> dict:
    from ml import train as T

    out: dict = {}
    for name, g in df.groupby("set", sort=False):
        out[name] = {"scams": int(g.label.sum()), "legitimate": int((g.label == 0).sum())}
        for side in ("old", "new"):
            warned = ~g[f"{side}_verdict"].isin(["low_risk", "no_result"])
            out[name][side] = {"warned": T.scores_of(g.label, warned),
                               "high_risk": T.scores_of(g.label, g[f"{side}_verdict"] == "high_risk")}
            if "lang" in g and g.lang.notna().all():
                out[name][side]["by_language"] = {k: T.scores_of(x.label, warned[x.index]) for k, x in g.groupby("lang")}
            # Among inputs scored in each band, how many were scams? The score is a ranking, not a probability.
            band = pd.cut(g[f"{side}_score"], [-1, 19, 39, 69, 89, 100], labels=["0-19", "20-39", "40-69", "70-89", "90-100"])
            out[name][side]["score_bands"] = {str(k): {"n": len(x), "scams": int(x.label.sum())}
                                              for k, x in g.groupby(band, observed=True)}
        # Messages that changed side: the only ones that carry evidence about which version is better.
        ok = {s: (~g[f"{s}_verdict"].isin(["low_risk", "no_result"])) == (g.label == 1) for s in ("old", "new")}
        out[name]["fixed"], out[name]["broken"] = int((ok["new"] & ~ok["old"]).sum()), int((ok["old"] & ~ok["new"]).sum())
    return out


def compare(old_code: Path, old_models: Path, new_models: Path, out: Path) -> dict:
    """Run both versions on every set, save the report and return it."""
    from app.detectors import sha256

    dropped: dict = {}
    df = pd.concat([message_sets(dropped), link_sets()], ignore_index=True)
    latency = {}
    for side, folder, models in (("old", old_code, old_models), ("new", Path(__file__).parent.parent, new_models)):
        res = run_side(folder.resolve(), models.resolve(), df.raw.tolist())
        df[f"{side}_score"], df[f"{side}_verdict"] = res.score, res.verdict
        latency[side] = {"n": len(res), "p50": round(res.ms.median(), 1), "p95": round(res.ms.quantile(0.95), 1)}
    out.mkdir(parents=True, exist_ok=True)
    hashes = {side: sha256(models / "text.joblib") for side, models in (("old", old_models), ("new", new_models))}
    result = {"text_model_sha256": hashes, "sets": report(df), "copies": dropped, "latency_ms": latency}
    (out / "comparison.json").write_text(json.dumps(result, indent=2, ensure_ascii=False))
    # The performance page shows these two, and only this script measures them.
    released = new_models / "metrics.json"
    metrics = json.loads(released.read_text())
    fresh = df[df.set == "OpenPhish, domains never seen before"]
    metrics["fresh_links"] = {"source": "OpenPhish", "collected": "20261225", "n": len(fresh),
                              "recall_score_at_least_40": round(float((fresh.new_score >= 40).mean()), 4)}
    metrics["latency_ms"] = {k: float(v) for k, v in latency["new"].items()}
    released.write_text(json.dumps(metrics, indent=2, ensure_ascii=False))
    df.to_csv(RAW / "comparison_rows.csv", index=False)  # full texts stay in the ignored folder
    return result


def main() -> None:
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("--old", type=Path, required=True)
    cli.add_argument("--models", type=Path, default=Path("models"), help="models of the new version")
    cli.add_argument("--out", type=Path, required=True)
    a = cli.parse_args()
    result = compare(a.old, a.old / "models", a.models, a.out)
    for name, r in result["sets"].items():
        o, n = r["old"]["warned"], r["new"]["warned"]
        print(f"{name} ({r['scams']} scams, {r['legitimate']} legitimate): recall {o['recall']} -> {n['recall']}, "
              f"false alarms {o['fpr']} -> {n['fpr']}, F1 {o['f1']} -> {n['f1']}, fixed {r['fixed']}, broken {r['broken']}")
    print(result["latency_ms"])


if __name__ == "__main__":
    main()
