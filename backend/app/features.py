"""Numeric features shared by training and serving, so the two can never drift apart."""
from __future__ import annotations

import math
import re
from collections import Counter

from .preprocess import Link, lang_profile, replace_links
from .rules import FREE_HOSTING, RISKY_TLDS, SHORTENERS, USER_PAGES, brand_in_host

# Registered domain only. In PhiUSIIL every legitimate link is "https://www.<domain>" with no path, so the scheme,
# path and subdomain teach the model the file format instead of phishing. Rules read those parts instead.
LINK_FEATURES = [
    "domain_len", "longest_token", "hyphen_count",
    "digit_count", "digit_ratio", "name_entropy", "vowel_ratio", "max_consonant_run", "distinct_char_ratio",
    "suffix_len", "suffix_risky", "suffix_common", "is_ip", "non_ascii", "brand_in_host", "sensitive_word",
]
LETTER_PATTERN = "letter_pattern"  # extra column: what the character model says about the name
_DIAL_CODE = re.compile(r"\*\d[\d*]*#")
MESSAGE_FEATURES = [
    "log_len", "link_count", "mask_count", "digit_ratio", "punct_ratio", "upper_ratio", "bangla", "latin",
    "non_bmp_ratio", "longest_token",
]
_SENSITIVE = re.compile(r"login|verif|secur|account|update|signin|bank|confirm|wallet|support|service|bonus|gift")
_COMMON = {"com", "org", "net", "edu", "gov", "com.bd", "gov.bd", "edu.bd", "org.bd", "co.uk", "de", "fr", "in"}


def entropy(s: str) -> float:
    if not s:
        return 0.0
    n = len(s)
    return -sum(c / n * math.log2(c / n) for c in Counter(s).values())


def judged_link(link: Link) -> Link | None:
    """The name the link model should read, or None when the address says nothing about its owner.

    On a free host the site's own name is judged, because the platform's name is the same for every site on it. The
    platform's ending carries no information either, so a neutral one takes its place.
    """
    if link.registered in SHORTENERS or link.host in USER_PAGES:
        return None
    if link.registered not in FREE_HOSTING:
        return link
    if not link.subdomain:
        return None
    name = link.subdomain.split(".")[-1]
    return Link(link.raw, f"{name}.com", "", name, "com", f"{name}.com", link.path)


def link_text(link: Link) -> str:
    return f"^{link.domain}.{link.suffix}$"


def link_features(link: Link) -> list[float]:
    name = link.domain
    letters = [c for c in name if c.isalpha()]
    digits = sum(c.isdigit() for c in name)
    runs = re.findall(r"[bcdfghjklmnpqrstvwxz]+", name) or [""]
    n = max(len(name), 1)
    own = Link(link.registered, link.registered, "", name, link.suffix, link.registered, "", link.is_ip)
    return [float(v) for v in (
        len(name), max(map(len, name.split("-"))), name.count("-"), digits, digits / n, entropy(name),
        sum(c in "aeiou" for c in letters) / max(len(letters), 1), max(map(len, runs)), len(set(name)) / n,
        len(link.suffix), link.suffix.split(".")[-1] in RISKY_TLDS, link.suffix in _COMMON, link.is_ip,
        not name.isascii(), brand_in_host(own) is not None, bool(_SENSITIVE.search(name)),
    )]


def message_features(text: str, link_count: int) -> list[float]:
    text = _DIAL_CODE.sub(" ", text)  # operator offers are full of codes such as *121*299#, which is normal
    n = max(len(text), 1)
    lang = lang_profile(text)
    return [
        math.log1p(len(text)), float(link_count), float(len(re.findall(r"<[A-Z]+>", text))),
        sum(c.isdigit() for c in text) / n, sum(not c.isalnum() and not c.isspace() for c in text) / n,
        sum(c.isupper() for c in text) / n, lang["bangla"], lang["latin"],
        sum(ord(c) > 0xFFFF for c in text) / n, float(max((len(t) for t in text.split()), default=0)),
    ]



def model_text(masked: str) -> str:
    """Text as the message model sees it: links become a tag, so it cannot memorise domains."""
    return re.sub(r"\s+", " ", replace_links(masked, " <URL> ")).strip().lower()
