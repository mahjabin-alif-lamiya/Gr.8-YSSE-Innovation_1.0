"""Training pipeline. The notebook calls these functions, and so do the tests.

Preprocessing, features and rules are imported from the backend, so the notebook trains on exactly what the
API will compute.
"""
from __future__ import annotations

import hashlib
import io
import json
import platform
import random
import re
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import IsolationForest
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupShuffleSplit, KFold

from app.detectors import ARTIFACTS, HIGH, LOW, Engine, ModelsUnavailable, sha256
from app.features import LETTER_PATTERN, LINK_FEATURES, link_features, link_text, message_features, model_text
from app.preprocess import parse_link, prepare
from app.rules import check_link, check_message, classify_scam_type, rule_risk
from ml.banglish import transliterate

SEED = 42
MAX_FPR = 0.02
SYNTHETIC_WEIGHT = 5.0
BANGLISH_WEIGHT = 0.5     # a machine-made copy counts half as much as the message it came from
NEAR_COPY = 0.8

# None = drop the row. English "spam" mixes adverts with scams. BTTC "spam" adds betting adverts, sports posts and even
# genuine myGP PIN and Daraz code messages, and leaving it out gave higher recall on the validation part.
LABELS = {
    "bangalabarta": {"smishing": 1, "smish": 1, "promotional": 0, "promo": 0, "normal": 0, "ham": 0},
    "bttc": {"spam": None, "ham": 0, "promo": 0, "promotional": 0},
    "english": {"smishing": 1, "ham": 0, "spam": None},
}


# --- loading ---------------------------------------------------------------------------------------------------------
def read_table(path: Path) -> pd.DataFrame:
    """Read a csv/xlsx, or the largest table inside a zip, without extracting anything to disk."""
    path = Path(path)
    data, name = path.read_bytes(), path.name
    if name.lower().endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            tables = [i for i in z.infolist() if i.filename.lower().endswith((".csv", ".xlsx"))
                      and not i.filename.startswith("__MACOSX")]
            if not tables:
                raise ValueError(f"No csv or xlsx inside {path}")
            best = max(tables, key=lambda i: i.file_size)
            data, name = z.read(best), best.filename
    if name.lower().endswith(".xlsx"):
        return pd.read_excel(io.BytesIO(data))
    for enc in ("utf-8-sig", "cp1252"):
        try:
            return pd.read_csv(io.BytesIO(data), encoding=enc)
        except UnicodeDecodeError:
            continue
    raise ValueError(f"Cannot decode {path}")


def load_messages(path: Path, source: str) -> pd.DataFrame:
    df = read_table(path)
    mapping = LABELS[source]
    norm = {c: df[c].astype(str).str.strip().str.lower() for c in df.columns}
    scores = {c: s.isin(mapping).mean() for c, s in norm.items()}
    label_col = max(scores, key=scores.get)
    if scores[label_col] < 0.95:
        raise ValueError(f"{path}: no label column found. Best was {label_col!r} with values "
                         f"{norm[label_col].value_counts().head(8).to_dict()}. Update LABELS in ml/train.py.")
    text_col = max((c for c in df.columns if c != label_col), key=lambda c: df[c].astype(str).str.len().mean())
    out = pd.DataFrame({"raw": df[text_col].astype(str), "label": norm[label_col].map(mapping), "source": source})
    out = out[out.label.notna() & out.raw.str.strip().ne("") & df[text_col].notna()].astype({"label": int})
    out["train_only"] = False
    print(f"{source}: text={text_col!r} label={label_col!r} rows={len(out)} scams={int(out.label.sum())}")
    return out.reset_index(drop=True)


def load_links(path: Path) -> pd.DataFrame:
    df = read_table(path)
    # PhiUSIIL uses 1 for legitimate. Flip it so 1 means phishing everywhere in this project.
    return pd.DataFrame({"url": df["URL"].astype(str), "label": 1 - df["label"].astype(int)})


# --- cleaning and splitting --------------------------------------------------------------------------------------------
def unify_masks(t: str) -> str:
    """Datasets hide numbers as 'XXXXX'. Put neutral digits back so our own masking gives every source the same tags,
    otherwise the model learns which dataset a message came from."""
    t = re.sub(r"(?<![\w/])(?:\+?88)?01[3-9]\d{0,4}[Xx*]{4,}", "01700000000", t)
    return re.sub(r"(?<![\w/])\d*[Xx]{5,}\d*(?![\w@])", "00000", t)


def clean_messages(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["raw"] = df.raw.map(unify_masks)
    preps = [prepare(t) for t in df.raw]
    df["masked"] = [p.text for p in preps]
    df["n_links"] = [len(p.links) for p in preps]
    df["x"] = df.masked.map(model_text)
    # \w misses Bangla vowel signs, so drop digits, tags and punctuation instead of keeping letters.
    key = df.x.str.replace(r"<\w+>|[0-9!-/:-@\[-`{-~।]", " ", regex=True).str.split()
    df["key"] = key.str.join(" ")
    df["group"] = key.map(lambda t: " ".join(t[:6]))
    clash = df.groupby("key").label.nunique()
    df = df[~df.key.isin(clash[clash > 1].index) & df.key.ne("")]
    # A copy that may be tested wins over a train-only copy.
    return df.sort_values("train_only", kind="stable").drop_duplicates("key").reset_index(drop=True)


def clean_links(df: pd.DataFrame) -> pd.DataFrame:
    parsed = [parse_link(u.strip()) for u in df.url]
    df = df.assign(link=parsed)
    df = df[df.link.notna()].copy()
    # The model sees the registered domain only, so one row per domain. Domains with both labels are dropped.
    df["group"] = [x.registered for x in df.link]
    clash = df.groupby("group").label.nunique()
    return df[~df.group.isin(clash[clash > 1].index)].drop_duplicates("group").reset_index(drop=True)


def split(df: pd.DataFrame, seed: int = SEED) -> pd.DataFrame:
    """70% train, 10% calibrate, 10% validate, 10% test. A group never crosses a boundary."""
    df = df.copy()
    df["part"] = "train"
    rest = df.index.to_numpy()
    for part, share in (("test", 0.10), ("val", 0.10 / 0.90), ("calib", 0.10 / 0.80)):
        g = GroupShuffleSplit(1, test_size=share, random_state=seed)
        keep, held = next(g.split(rest, groups=df.loc[rest, "group"]))
        df.loc[rest[held], "part"] = part
        rest = rest[keep]
    if "train_only" in df:
        # Written examples always train. Real messages that start the same way move with them, so none is tested.
        df.loc[df.group.isin(df.loc[df.train_only, "group"]), "part"] = "train"
    return df.reset_index(drop=True)


def key_hash(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()[:16]


def frozen_split(df: pd.DataFrame, path: Path) -> pd.DataFrame:
    """The message split of version 1.1.0, read from a file.

    `split` draws at random over all rows, so adding one written example used to move real messages between training
    and test. With the file, a message once tested is never trained on. Rows that are not in the file only train, and
    are dropped when they start like a held-out message.
    """
    parts = pd.read_csv(path, index_col="key").part
    df = df.assign(part=df.key.map(key_hash).map(parts))
    held_groups = set(df[df.part.isin(["calib", "val", "test"])].group)
    new = df.part.isna()
    return df[~(new & df.group.isin(held_groups))].fillna({"part": "train"}).reset_index(drop=True)


def drop_near_copies(df: pd.DataFrame) -> pd.DataFrame:
    """Remove training messages that nearly repeat a held-out one, so held-out results are not flattered."""
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), min_df=2, max_features=60_000, dtype=np.float32)
    X = vec.fit_transform(df.x)
    train_rows = np.flatnonzero((df.part == "train").to_numpy())
    closest = np.asarray((X[train_rows] @ X[np.flatnonzero((df.part != "train").to_numpy())].T).max(axis=1).todense())
    return df.drop(index=df.index[train_rows[closest.ravel() >= NEAR_COPY]]).reset_index(drop=True)


def drop_reviewed_labels(df: pd.DataFrame, path: Path) -> pd.DataFrame:
    """Leave out training messages whose published label looks wrong. Held-out parts are never touched."""
    wrong = set(pd.read_csv(path).key)
    return df[~((df.part == "train") & df.key.map(key_hash).isin(wrong))].reset_index(drop=True)


def language(masked: str) -> str:
    """bn, banglish or en. Banglish = Latin letters with at least two common Bangla words, so it can miss some."""
    plain = re.sub(r"<\w+>|https?\S+", "", masked)
    bangla, latin = len(re.findall("[\u0980-\u09ff]", plain)), len(re.findall("[A-Za-z]", plain))
    if bangla and bangla >= 0.3 * latin:
        return "bn"
    return "banglish" if len({w.lower() for w in _BANGLISH.findall(plain)}) >= 2 else "en"


_BANGLISH = re.compile(r"\b(?:apnar|apni|ami|amar|tomar|taka|korun|kore|hobe|theke|jonno|koro|din|ache|nai|vai|bhai|ekhon|"
                       r"pathan|jabe|nite|paben|sathe|ektu|korte|hoyeche|kalke|dekho|bolen|bolun)\b", re.I)


# --- training ----------------------------------------------------------------------------------------------------------
def anchor(model: dict, threshold: float) -> dict:
    """Shift the score so the validation threshold for the false-alarm cap lands on 0.40, the "suspicious" line.

    The order of messages does not change. After this the value is a risk score, not the chance of being a scam.
    """
    t = min(max(threshold, 1e-6), 1 - 1e-6)
    model["b"] += float(np.log(LOW / (100 - LOW)) - np.log(t / (1 - t)))
    return model


def platt(scores: np.ndarray, y: np.ndarray) -> tuple[float, float]:
    lr = LogisticRegression(alpha=1e-6, max_iter=1000).fit(np.asarray(scores).reshape(-1, 1), y)
    return float(lr.coef_[0][0]), float(lr.intercept_[0])


def train_text(df: pd.DataFrame, max_features: int = 60_000) -> dict:
    tr, ca = df[df.part == "train"], df[df.part == "calib"]
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), min_df=2, max_features=max_features,
                          lowercase=False, dtype=np.float32)
    clf = LogisticRegression(alpha=0.1, class_weight="balanced", max_iter=2000)
    bangla = tr[(tr.masked.map(language) == "bn") & ~tr.train_only]
    latin = [model_text(prepare(transliterate(t)).text) for t in bangla.raw]
    # The few written examples count more, or thousands of public messages drown them out.
    weight = np.r_[np.where(tr.train_only, SYNTHETIC_WEIGHT, 1.0), np.full(len(latin), BANGLISH_WEIGHT)]
    clf.fit(vec.fit_transform([*tr.x, *latin]), np.r_[tr.label, bangla.label], sample_weight=weight)
    a, b = platt(clf.decision_function(vec.transform(ca.x)), ca.label.to_numpy())
    model, va = {"vectorizer": vec, "clf": clf, "a": a, "b": b}, df[df.part == "val"]
    return anchor(model, pick_threshold(va.label, text_probs(model, va.x)))


def link_matrix(df: pd.DataFrame) -> np.ndarray:
    return np.array([link_features(x) for x in df.link])


def fit_letters(texts: np.ndarray, y: np.ndarray) -> tuple[TfidfVectorizer, LogisticRegression]:
    vec = TfidfVectorizer(analyzer="char", ngram_range=(1, 5), min_df=3, max_features=100_000, sublinear_tf=True,
                          lowercase=False, dtype=np.float32)
    return vec, LogisticRegression(alpha=1.0, max_iter=300).fit(vec.fit_transform(texts), y)


def train_links(df: pd.DataFrame) -> dict:
    """LightGBM on shape features plus one column from a character model of the name."""
    texts, y = np.array([link_text(x) for x in df.link], dtype=object), df.label.to_numpy()
    tr, ca, va = ((df.part == p).to_numpy() for p in ("train", "calib", "val"))
    vec, clf = fit_letters(texts[tr], y[tr])
    letters = clf.decision_function(vec.transform(texts))
    # Training rows need a value from a model that has not seen them, or LightGBM would trust the column too much.
    rows = np.flatnonzero(tr)
    for a, b in KFold(5, shuffle=True, random_state=SEED).split(rows):
        v, c = fit_letters(texts[rows[a]], y[rows[a]])
        letters[rows[b]] = c.decision_function(v.transform(texts[rows[b]]))
    X = np.column_stack([link_matrix(df), letters])
    ds = lgb.Dataset(X[tr], y[tr], feature_name=[*LINK_FEATURES, LETTER_PATTERN])
    params = {"objective": "binary", "learning_rate": 0.05, "num_leaves": 31, "min_data_in_leaf": 50,
              "feature_fraction": 0.8, "bagging_fraction": 0.8, "bagging_freq": 1, "seed": SEED, "verbose": -1}
    booster = lgb.train(params, ds, 600, valid_sets=[lgb.Dataset(X[va], y[va], reference=ds)],
                        callbacks=[lgb.early_stopping(40, verbose=False)])
    a, b = platt(booster.predict(X[ca], raw_score=True), y[ca])
    model = {"booster": booster, "vectorizer": vec, "clf": clf, "a": a, "b": b}
    return anchor(model, pick_threshold(y[va], link_probs(model, df[df.part == "val"])))


def build_similarity(df: pd.DataFrame, text_model: dict, size: int = 400) -> dict:
    scams = df[(df.part == "train") & (df.label == 1) & ~df.train_only]
    scams = scams.sample(min(size, len(scams)), random_state=SEED)
    matrix = text_model["vectorizer"].transform(scams.x)
    legit = df[(df.part == "val") & (df.label == 0)]
    sims = (text_model["vectorizer"].transform(legit.x) @ matrix.T).toarray().max(axis=1)
    # At most about 1% of legitimate validation messages may match a known scam.
    return {"matrix": matrix, "types": [classify_scam_type(t) for t in scams.masked],
            "threshold": float(max(0.5, np.quantile(sims, 0.99)))}


def train_anomaly(df: pd.DataFrame) -> dict:
    def rows(part: str) -> np.ndarray:
        d = df[(df.part == part) & (df.label == 0)]
        return np.array([message_features(t, n) for t, n in zip(d.masked, d.n_links)])

    forest = IsolationForest(n_estimators=100, random_state=SEED).fit(rows("train"))
    return {"forest": forest, "threshold": float(np.quantile(forest.score_samples(rows("val")), 0.01))}


# --- measuring ---------------------------------------------------------------------------------------------------------
def scores_of(y, flagged) -> dict:
    y, f = np.asarray(y).astype(bool), np.asarray(flagged).astype(bool)
    tp, fp, fn, tn = int((y & f).sum()), int((~y & f).sum()), int((y & ~f).sum()), int((~y & ~f).sum())
    div = lambda a, b: round(a / b, 4) if b else None
    return {"n": len(y), "tp": tp, "fp": fp, "fn": fn, "tn": tn, "accuracy": div(tp + tn, len(y)), "precision": div(tp, tp + fp),
            "recall": div(tp, tp + fn), "f1": div(2 * tp, 2 * tp + fp + fn), "fpr": div(fp, fp + tn)}


def pick_threshold(y, p, max_fpr: float = MAX_FPR) -> float:
    """Lowest threshold whose false-positive rate on validation stays within the cap: highest recall allowed."""
    legit = np.sort(np.asarray(p)[np.asarray(y) == 0])[::-1]
    allowed = int(max_fpr * len(legit))
    return float(np.nextafter(legit[allowed], 2.0)) if len(legit) else 0.5


def text_probs(model: dict, x) -> np.ndarray:
    return 1 / (1 + np.exp(-(model["a"] * model["clf"].decision_function(model["vectorizer"].transform(x)) + model["b"])))


def link_probs(model: dict, df: pd.DataFrame) -> np.ndarray:
    letters = model["clf"].decision_function(model["vectorizer"].transform([link_text(x) for x in df.link]))
    X = np.column_stack([link_matrix(df), letters])
    return 1 / (1 + np.exp(-(model["a"] * model["booster"].predict(X, raw_score=True) + model["b"])))


def model_report(df: pd.DataFrame, probs: np.ndarray) -> dict:
    va, te = (df.part == "val").to_numpy(), (df.part == "test").to_numpy()
    y = df.label.to_numpy()
    t = pick_threshold(y[va], probs[va])
    out = {"threshold": round(t, 4), "at_fpr_cap": scores_of(y[te], probs[te] >= t),
           "at_0.5": scores_of(y[te], probs[te] >= 0.5)}
    if "source" in df:
        out["by_source"] = {s: scores_of(y[te & (df.source == s).to_numpy()], probs[te & (df.source == s).to_numpy()] >= t)
                            for s in sorted(df.source.unique())}
    return out


def shortcut_check(urls: pd.DataFrame) -> dict:
    """Can three formatting flags alone 'detect phishing'? If yes, the raw links leak the label."""
    X = np.array([[u.lower().startswith("https://"), "://www." in u.lower(),
                   "/" in re.sub(r"^\w+://", "", u).rstrip("/")] for u in urls.url], dtype=float)
    y = urls.label.to_numpy()
    cut = np.random.default_rng(SEED).random(len(y)) < 0.8
    clf = LogisticRegression().fit(X[cut], y[cut])
    return scores_of(y[~cut], clf.predict(X[~cut]))


def run_engine(engine: Engine, texts) -> pd.DataFrame:
    rows = []
    for t in texts:
        try:
            r = engine.analyze(t)
            rows.append((r["score"], r["verdict"]))
        except ModelsUnavailable:
            rows.append((np.nan, "no_result"))
    return pd.DataFrame(rows, columns=["score", "verdict"])


def verdict_report(y, res: pd.DataFrame) -> dict:
    """Two readings: warned = anything but low risk, high_risk = red verdict only."""
    return {"warned": scores_of(y, ~res.verdict.isin(["low_risk", "no_result"])),
            "high_risk": scores_of(y, res.verdict == "high_risk"),
            "score_at_least_40": scores_of(y, res.score >= LOW), "score_at_least_70": scores_of(y, res.score >= HIGH),
            "verdicts": res.verdict.value_counts().to_dict()}


def compare_systems(engine: Engine, df: pd.DataFrame, limit: int = 2000) -> dict:
    te = df[df.part == "test"]
    te = te.sample(min(limit, len(te)), random_state=SEED)

    def rules_only(raw: str) -> float:
        p = prepare(raw)
        found = [rule_risk(check_message(p.text)), *(rule_risk(check_link(x, p.text)) for x in p.links)]
        return max((v for v in found if v is not None), default=0.0)

    model = engine.models["text_model"]
    return {"rules_only": scores_of(te.label, [100 * rules_only(r) >= LOW for r in te.raw]),
            "text_model_only": scores_of(te.label, 100 * text_probs(model, te.x) >= LOW),
            "full_system": verdict_report(te.label, run_engine(engine, te.raw))}


def leave_type_out(df: pd.DataFrame, min_count: int = 20) -> dict:
    """Hide one scam type from training, then see whether the text model still catches it."""
    df = df.assign(kind=np.where(df.label == 1, [classify_scam_type(t) for t in df.masked], "legit"))
    out = {}
    for kind, n in df[(df.label == 1) & ~df.train_only].kind.value_counts().items():
        if n < min_count or kind == "other":
            continue
        hidden = df.kind == kind
        model = train_text(df[~hidden], max_features=30_000)
        val = df[(df.part == "val") & ~hidden]
        t = pick_threshold(val.label, text_probs(model, val.x))
        held = df[hidden & ~df.train_only]
        out[kind] = {"n": len(held), "recall": round(float((text_probs(model, held.x) >= t).mean()), 4),
                     "rules_recall": round(float(np.mean([100 * (rule_risk(check_message(m)) or 0) >= LOW
                                                          for m in held.masked])), 4)}
    return out


_SWAP = str.maketrans({"a": "а", "e": "е", "o": "о", "c": "с", "p": "р"})  # Latin to Cyrillic lookalikes


def edits(seed: int = SEED) -> dict:
    rng = random.Random(seed)

    def typo(t: str) -> str:
        words = t.split(" ")
        for i, w in enumerate(words):
            if len(w) > 4 and "." not in w and rng.random() < 0.3:
                j = rng.randrange(1, len(w) - 2)
                words[i] = w[:j] + w[j + 1] + w[j] + w[j + 2:]
        return " ".join(words)

    return {
        "typo": typo,
        "lookalike_letters": lambda t: t.translate(_SWAP),
        "invisible_characters": lambda t: "\u200b".join(t),
        "extra_spaces": lambda t: re.sub(r"\b(\w{2})(\w{3,})\b", r"\1 \2", t),
        "shortened_link": lambda t: re.sub(r"(?:https?://|www\.)\S+", "https://bit.ly/3xAmPle", t),
    }


def handwritten_check(engine: Engine, path: Path) -> tuple[dict, pd.DataFrame]:
    """Messages written by hand to probe gaps. A smoke test, not a benchmark: report it as such."""
    df = pd.read_csv(path)
    df = pd.concat([df, run_engine(engine, df.text)], axis=1)
    warned = ~df.verdict.isin(["low_risk", "no_result"])
    out = {"all": scores_of(df.label, warned)}
    out |= {lang: scores_of(g.label, warned[g.index]) for lang, g in df.groupby("lang")}
    return out, df


def edit_test(engine: Engine, df: pd.DataFrame, limit: int = 500) -> dict:
    scams = df[(df.part == "test") & (df.label == 1)]
    scams = scams.sample(min(limit, len(scams)), random_state=SEED).raw
    recall = lambda texts: round(float((run_engine(engine, texts).score >= LOW).mean()), 4)
    base = recall(scams)
    out = {"n": len(scams), "original": base}
    for name, fn in edits().items():
        r = recall([fn(t) for t in scams])
        out[name] = {"recall": r, "drop_points": round(100 * (base - r), 1)}
    return out


# --- saving ------------------------------------------------------------------------------------------------------------
def file_hash(path: Path) -> str:
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def save(models_dir: Path, models: dict, version: str, data_files: dict[str, Path]) -> None:
    models_dir = Path(models_dir)
    models_dir.mkdir(parents=True, exist_ok=True)
    for name, obj in models.items():
        joblib.dump(obj, models_dir / ARTIFACTS[name], compress=3)
    manifest = {
        "model_version": version, "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "python": platform.python_version(), "scikit_learn": sklearn.__version__, "lightgbm": lgb.__version__,
        "files": {ARTIFACTS[n]: sha256(models_dir / ARTIFACTS[n]) for n in models},
        "data": {n: {"file": Path(p).name, "sha256": file_hash(p)} for n, p in data_files.items()},
    }
    (models_dir / "manifest.json").write_text(json.dumps(manifest, indent=2))


def save_metrics(models_dir: Path, metrics: dict) -> None:
    (Path(models_dir) / "metrics.json").write_text(json.dumps(metrics, indent=2, ensure_ascii=False))
