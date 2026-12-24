"""Input preparation shared by the API and the training code.

Order matters: normalise, pull out emails and links, then mask personal numbers.
Nothing here makes a network call.
"""
from __future__ import annotations

import ipaddress
import re
import unicodedata
from dataclasses import dataclass, field

import tldextract

# Bundled public suffix snapshot only: no download at runtime.
_EXTRACT = tldextract.TLDExtract(cache_dir=None, suffix_list_urls=(), fallback_to_snapshot=True)

# Reserved names (RFC 2606) are not in the suffix list but are used in the demo inputs.
RESERVED_TLDS = {"example", "test", "invalid", "localhost"}

_BN_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
_INVISIBLE = re.compile("[\u200b\u2060\ufeff\u00ad\u180e\u202a-\u202e\u2066-\u2069]")
# Invisible control characters. PostgreSQL also refuses to store NUL. Tab and line breaks stay.
_CONTROL = re.compile("[\x00-\x08\x0b\x0c\x0e-\x1f]")
_JOINERS = re.compile("[\u200c\u200d]")
_BENGALI = re.compile("[\u0980-\u09ff]")
_HYPHENS = re.compile("[\u2010\u2011\u2012\u2013\u2014\u2015\u2212\ufe63\uff0d]")

# Characters that look like Latin letters. NFKC does not fold these.
CONFUSABLES = str.maketrans({
    "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "і": "i", "ј": "j", "ѕ": "s",
    "к": "k", "м": "m", "т": "t", "в": "b", "н": "h", "ԁ": "d", "ɡ": "g", "ո": "n", "ս": "u",
    "ο": "o", "α": "a", "ν": "v", "ρ": "p", "τ": "t", "ι": "i", "κ": "k", "ε": "e",
    "0": "o", "1": "l", "3": "e", "5": "s", "@": "a", "$": "s", "!": "i", "|": "l",
})

# Letters only, for message text: digits and symbols must keep their meaning there.
LETTER_FOLD = {k: v for k, v in CONFUSABLES.items() if chr(k).isalpha()}
LETTER_FOLD |= {ord(chr(k).upper()): v.upper() for k, v in LETTER_FOLD.items() if len(chr(k).upper()) == 1}

# "http://bkash.com@evil.com" opens evil.com. The part before @ is a disguise, not an email address.
USERINFO_RE = re.compile(r"((?:https?|hxxps?)://)([^\s/@?#]*)@", re.IGNORECASE)
EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
URL_RE = re.compile(
    r"(?:(?:https?://|hxxps?://)[^\s<>\"']+)"
    r"|(?:www\.[^\s<>\"']+)"
    r"|(?:\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,23}\b(?:/[^\s<>\"']*)?)",
    re.IGNORECASE,
)
_OTP_CTX = r"(?:otp|pin|code|password|passcode|কোড|ওটিপি|পিন|পাসওয়ার্ড)"
OTP_RE = re.compile(_OTP_CTX + r"[^\d\n]{0,20}(\d{4,8})\b|\b(\d{4,8})[^\d\n]{0,12}" + _OTP_CTX, re.IGNORECASE)
PHONE_RE = re.compile(r"(?<!\d)(?:\+?88)?0?1[3-9]\d{8}(?!\d)")
CARD_RE = re.compile(r"(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)")
LONGNUM_RE = re.compile(r"(?<!\d)\d{9,18}(?!\d)")
SHORTNUM_RE = re.compile(r"(?<!\d)\d{4,8}(?!\d)")

MAX_CHARS = 5000
MAX_LINKS = 10


@dataclass
class Link:
    raw: str          # as written (after normalisation)
    host: str         # lower-case host, punycode decoded
    subdomain: str
    domain: str       # registrable label, e.g. "bkash"
    suffix: str       # e.g. "com", "gov.bd"
    registered: str   # domain + "." + suffix
    path: str         # path + query, may be ""
    is_ip: bool = False
    punycode: bool = False
    non_ascii: bool = False
    disguised: bool = False  # had a "name@" part in front of the real host

    @property
    def defanged(self) -> str:
        return re.sub(r"^http", "hxxp", re.sub(r"\d{4,}", "<NUM>", self.raw)).replace(".", "[.]")


@dataclass
class Prepared:
    text: str                       # normalised and masked: the only text that is stored
    links: list[Link] = field(default_factory=list)
    masked_counts: dict[str, int] = field(default_factory=dict)


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)
    text = _CONTROL.sub("", _INVISIBLE.sub("", text))
    text = _HYPHENS.sub("-", text)

    # Keep ZWJ/ZWNJ only between two Bangla letters, where they change spelling.
    def _joiner(m: re.Match) -> str:
        s, i = m.string, m.start()
        before = s[i - 1] if i > 0 else ""
        after = s[i + 1] if i + 1 < len(s) else ""
        return m.group(0) if _BENGALI.match(before) and _BENGALI.match(after) else ""

    text = _JOINERS.sub(_joiner, text)
    return re.sub(r"[ \t]+", " ", text).strip()


def skeleton(s: str) -> str:
    """Map lookalike characters to Latin so 'bkаsh' (Cyrillic a) compares equal to 'bkash'."""
    s = s.lower().translate(CONFUSABLES)
    return s.replace("rn", "m").replace("vv", "w")


def split_host(host: str) -> tuple[str, str, str]:
    ext = _EXTRACT(host)
    if ext.suffix:
        return ext.subdomain, ext.domain, ext.suffix
    parts = host.split(".")
    if len(parts) >= 2 and parts[-1] in RESERVED_TLDS:
        return ".".join(parts[:-2]), parts[-2], parts[-1]
    return "", "", ""


def parse_link(raw: str) -> Link | None:
    raw = raw.rstrip(".,;:!?)»'\"।")
    s = re.sub(r"^hxxp", "http", raw, flags=re.IGNORECASE)
    s = re.sub(r"^[a-z][a-z0-9+.-]*://", "", s, flags=re.IGNORECASE)
    host, _, rest = s.partition("/")
    _, at, host = host.rpartition("@")
    host = host.split(":")[0].lower().strip(".")
    path = ("/" + rest) if rest else ""
    if not host or len(host) > 253:  # longer names cannot exist in DNS
        return None
    punycode = "xn--" in host
    if punycode:
        try:
            host = host.encode("ascii").decode("idna")
        except (UnicodeError, ValueError):
            pass
    try:
        ipaddress.ip_address(host)
        return Link(raw, host, "", host, "", host, path, is_ip=True, disguised=bool(at))
    except ValueError:
        pass
    sub, dom, suf = split_host(host)
    if not suf:
        return None  # "e.g", "Mr.Rahim" and other words with a dot
    return Link(raw, host, sub, dom, suf, f"{dom}.{suf}", path,
                punycode=punycode, non_ascii=not host.isascii(), disguised=bool(at))


def mask(text: str) -> tuple[str, dict[str, int]]:
    """Replace personal numbers with type tags. The tag stays because its presence is a signal."""
    counts: dict[str, int] = {}

    def sub(pattern: re.Pattern, tag: str, s: str, group: int | None = None) -> str:
        def repl(m: re.Match) -> str:
            counts[tag] = counts.get(tag, 0) + 1
            if group is None:
                return f"<{tag}>"
            g = next(i for i in range(1, (m.lastindex or 0) + 1) if m.group(i))
            return m.group(0)[: m.start(g) - m.start()] + f"<{tag}>" + m.group(0)[m.end(g) - m.start():]
        return pattern.sub(repl, s)

    text = sub(OTP_RE, "OTP", text, group=1)
    text = sub(PHONE_RE, "PHONE", text)
    text = sub(CARD_RE, "CARD", text)
    text = sub(LONGNUM_RE, "ACCOUNT", text)
    text = sub(SHORTNUM_RE, "NUM", text)
    return text, counts


def prepare(text: str) -> Prepared:
    """Normalise, mask emails, extract links, then mask numbers. Only `Prepared.text` may be stored."""
    text = normalize(text).translate(_BN_DIGITS)
    counts: dict[str, int] = {}
    # Keep the disguise visible, drop any password in it, and hide its @ from the email mask.
    text = USERINFO_RE.sub(lambda m: m.group(1) + m.group(2).split(":")[0] + "\0", text)
    text, n_mail = EMAIL_RE.subn("<EMAIL>", text)
    text = text.replace("\0", "@")
    if n_mail:
        counts["EMAIL"] = n_mail

    links: list[Link] = []
    seen: set[str] = set()
    out, last = [], 0

    def add_text(chunk: str) -> None:
        masked, c = mask(chunk.translate(LETTER_FOLD))
        out.append(masked)
        for k, v in c.items():
            counts[k] = counts.get(k, 0) + v

    for m in URL_RE.finditer(text):
        link = parse_link(m.group(0))
        if not link:
            continue
        add_text(text[last:m.start()])
        # Paths can carry a phone number or token, so long digit runs are masked in stored text.
        out.append(re.sub(r"\d{4,}", "<NUM>", link.raw))
        last = m.start() + len(link.raw)
        if link.raw not in seen:
            seen.add(link.raw)
            links.append(link)
    add_text(text[last:])
    return Prepared("".join(out), links, counts)


def replace_links(text: str, tag: str) -> str:
    return URL_RE.sub(lambda m: tag if parse_link(m.group(0)) else m.group(0), text)


def lang_profile(text: str) -> dict[str, float]:
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return {"bangla": 0.0, "latin": 0.0}
    bn = sum(1 for c in letters if _BENGALI.match(c))
    lat = sum(1 for c in letters if c.isascii())
    return {"bangla": bn / len(letters), "latin": lat / len(letters)}
