"""False alarms on Banglish that people wrote: comments from BnSentMix (MIT licence), not SMS.

    curl -L -o ml/data/raw/bnsentmix.csv https://huggingface.co/datasets/aplycaebous/BnSentMix/resolve/main/dataset.csv
    python -m ml.human_banglish

It has no scam labels, so it says nothing about how many scams are caught. Half of the comments, chosen by hash, is
measured here. The other half is free for training, so the two never mix.
"""
import hashlib
import random
from collections import Counter

import pandas as pd

from app import config
from app.detectors import Engine
from app.preprocess import prepare


def main(limit: int = 4000) -> None:
    comments = pd.read_csv(config.BACKEND / "ml/data/raw/bnsentmix.csv")["Sentence"].drop_duplicates()
    test = [s for s in comments if any(c.isalnum() for c in s)
            and hashlib.sha256(prepare(s).text.lower().encode()).digest()[0] % 2 == 0]
    random.Random(0).shuffle(test)
    engine, test = Engine(config.MODELS_DIR), test[:limit]
    seen = Counter(engine.analyze_prepared(prepare(s), set(), False)["verdict"] for s in test)
    alarms = (seen["suspicious"] + seen["high_risk"]) / len(test)
    print(f"{len(test)} comments {dict(seen)}\nfalse alarms {alarms:.1%} +- {1.96 * (alarms * (1 - alarms) / len(test)) ** .5:.1%}, "
          f"sent to a person {seen['needs_review'] / len(test):.1%}")


if __name__ == "__main__":
    main()
