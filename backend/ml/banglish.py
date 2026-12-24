"""Rewrites Bangla-script messages in Latin letters, the way people type Banglish on a phone.

No public dataset has labelled Banglish scams, so the training part of the Bangla data is transliterated. The output is
MACHINE-MADE: it trains the model and probes it on held-out rows, and is always reported as transliterated, not real.
"""
from __future__ import annotations

import random
import re

# English and brand words keep their usual spelling.
LOAN = {
    "একাউন্ট": "account", "অ্যাকাউন্ট": "account", "এ্যাকাউন্ট": "account", "ওটিপি": "otp", "পিন": "pin", "কোড": "code",
    "লিংক": "link", "লিঙ্ক": "link", "ক্লিক": "click", "বিকাশ": "bkash", "নগদ": "nagad", "রকেট": "rocket", "ব্যাংক": "bank",
    "মোবাইল": "mobile", "নম্বর": "number", "নাম্বার": "number", "নম্বরে": "number e", "নাম্বারে": "number e",
    "অফার": "offer", "অ্যাপ": "app", "কল": "call", "মেসেজ": "message", "টেলিগ্রাম": "telegram", "ফ্রি": "free",
    "রিচার্জ": "recharge", "ডাউনলোড": "download", "ইন্টারনেট": "internet", "মিনিট": "minute", "কার্ড": "card", "সিম": "sim",
    "বোনাস": "bonus", "ক্যাশব্যাক": "cashback", "ভিজিট": "visit", "ডায়াল": "dial", "অনলাইন": "online", "জব": "job",
    "হোয়াটসঅ্যাপ": "whatsapp", "ফোন": "phone", "আপডেট": "update", "ভেরিফাই": "verify", "ব্লক": "block",
}
# The last three are \u09dc \u09dd \u09df: written as one code point, because the two-part form would shift the pairs.
_CONS = dict(zip("কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহৎ\u09dc\u09dd\u09df", (
    "k kh g gh ng ch ch j jh n t th d dh n t th d dh n p f b v m j r l sh sh s h t r r y").split()))
_VOWEL = dict(zip("অআইঈউঊঋএঐওঔ", "o a i i u u ri e oi o ou".split()))
_SIGN = dict(zip("ািীুূৃেৈোৌ", "a i i u u ri e oi o ou".split()))
_OTHER = {"\u0982": "ng", "\u0983": "", "\u0981": "", "\u09cd": ""}
_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
_WORD = re.compile("[\u0980-\u09ff\u200c\u200d]+")


def _word(w: str, rng: random.Random) -> str:
    w = w.replace("\u09a1\u09bc", "\u09dc").replace("\u09a2\u09bc", "\u09dd").replace("\u09af\u09bc", "\u09df")
    w = w.strip("\u200c\u200d").translate(_DIGITS)
    for stem in (w, w[:-1] if w.endswith("ে") else "", w[:-2] if w.endswith(("ের", "টি")) else ""):
        if stem in LOAN:
            tail = w[len(stem):]
            return LOAN[stem] + {"": "", "ে": " e", "ের": " er", "টি": " ti"}[tail]
    out = []
    for i, c in enumerate(w):
        nxt = w[i + 1] if i + 1 < len(w) else ""
        if c in _CONS:
            if c == "য" and i and w[i - 1] == "্":  # jophola
                out.append("y" if rng.random() < 0.5 else "")
                continue
            out.append(_CONS[c])
            silent = nxt in _SIGN or nxt == "্"
            if silent:
                continue
            after_cluster = i and w[i - 1] == "্"
            # The spoken "o" is written after a cluster and in the first syllable, and often dropped elsewhere.
            if nxt == "" and not after_cluster:
                continue
            if after_cluster or i == 0 or rng.random() < 0.55:
                out.append("o")
        else:
            out.append(_VOWEL.get(c, _SIGN.get(c, _OTHER.get(c, c))))
    return "".join(out)


def transliterate(text: str, seed: int = 0) -> str:
    """Same text and seed always give the same spelling. Links, digits and Latin words stay as they are."""
    rng = random.Random(f"{seed}:{text}")
    return _WORD.sub(lambda m: _word(m.group(0), rng), text.replace("।", "."))
