"""Named, readable evidence. Each hit becomes a reason on screen, so nothing here is hidden."""
from __future__ import annotations

import re
from dataclasses import dataclass

from .preprocess import Link, skeleton

# Risk each strength adds. Hits are combined with noisy-OR: 1 - product(1 - weight).
WEIGHTS = {"strong": 0.6, "medium": 0.3, "weak": 0.1}


@dataclass(frozen=True)
class Brand:
    official: frozenset[str]       # registered domains the brand really uses
    words: tuple[str, ...]         # how messages name it
    host_words: tuple[str, ...]    # how fake addresses name it


def _b(official: str, words: str, host: str) -> Brand:
    return Brand(frozenset(official.split()), tuple(words.split("|")), tuple(host.split()))


# Team: confirm every official domain by hand before the demo.
BRANDS: dict[str, Brand] = {
    "bKash": _b("bkash.com bka.sh", "bkash|bikash|বিকাশ", "bkash bikash"),
    "Nagad": _b("nagad.com.bd", "nagad|নগদ একাউন্ট|নগদ অ্যাকাউন্ট", "nagad"),
    "Rocket": _b("dutchbanglabank.com", "dutch bangla|dutch-bangla|dbbl|ডাচ বাংলা|ডাচ-বাংলা", "dutchbangla dbbl"),
    "Upay": _b("upaybd.com", "upay|উপায় একাউন্ট", "upaybd"),
    "BRAC Bank": _b("bracbank.com", "brac bank|ব্র্যাক ব্যাংক", "bracbank"),
    "City Bank": _b("thecitybank.com", "city bank|সিটি ব্যাংক", "citybank"),
    "Islami Bank": _b("islamibankbd.com", "islami bank|ইসলামী ব্যাংক", "islamibank"),
    "Sonali Bank": _b("sonalibank.com.bd", "sonali bank|সোনালী ব্যাংক", "sonalibank"),
    "Grameenphone": _b("grameenphone.com mygp.li", "grameenphone|গ্রামীণফোন", "grameenphone"),
    "Robi": _b("robi.com.bd", "robi axiata", "robiaxiata"),
    "Banglalink": _b("banglalink.net", "banglalink|বাংলালিংক", "banglalink"),
    "Pathao": _b("pathao.com", "pathao|পাঠাও অ্যাপ", "pathao"),
    "Daraz": _b("daraz.com.bd daraz.com", "daraz|দারাজ", "daraz"),
    "PayPal": _b("paypal.com", "paypal", "paypal"),
    "Facebook": _b("facebook.com fb.com", "facebook|ফেসবুক", "facebook"),
    "WhatsApp": _b("whatsapp.com wa.me", "whatsapp|হোয়াটসঅ্যাপ", "whatsapp"),
    "Google": _b("google.com google.com.bd goo.gl", "google|গুগল", "google"),
    "Microsoft": _b("microsoft.com live.com office.com", "microsoft", "microsoft"),
    "Apple": _b("apple.com icloud.com", "icloud|apple id", "appleid icloud"),
    "Netflix": _b("netflix.com", "netflix", "netflix"),
    "Amazon": _b("amazon.com", "amazon", "amazon"),
}
# These are named as a contact channel far more often than they are impersonated.
CHANNEL_BRANDS = {"WhatsApp", "Facebook", "Google"}
OFFICIAL_DOMAINS = frozenset(d for b in BRANDS.values() for d in b.official)

SHORTENERS = frozenset(
    "bit.ly tinyurl.com t.co goo.gl is.gd cutt.ly rb.gy shorturl.at ow.ly tiny.cc s.id rebrand.ly "
    "t.ly bit.do short.gy v.ht urlz.fr".split())
RISKY_TLDS = frozenset(
    "xyz top click live shop online site icu buzz cfd sbs cyou rest monster quest fun vip tk ml ga cf gq".split())
# Anyone can publish under these, so the domain's own reputation says little. Almost half of the phishing links in
# PhiUSIIL sit on such hosts.
FREE_HOSTING = frozenset(
    "weebly.com web.app firebaseapp.com github.io blogspot.com wixsite.com netlify.app vercel.app pages.dev "
    "workers.dev r2.dev glitch.me 000webhostapp.com webflow.io repl.co replit.app weeblysite.com square.site xsph.ru "
    "pantheonsite.io godaddysites.com duckdns.org webwave.dev fleek.co fleek.one tw1.ru yolasite.com appspot.com run.app "
    "myportfolio.com plesk.page start.page boxmode.io swtest.ru jimdosite.com webcindario.com mystrikingly.com "
    "herokuapp.com onrender.com rf.gd codeanyapp.com azurewebsites.net surge.sh brizy.site bio.site framer.app "
    "framer.website gitbook.io bolt.host lovable.app craftum.io ipfs.io dweb.link cf-ipfs.com cloudflare-ipfs.com "
    "w3s.link".split())
# Google owns the domain, but any visitor can publish a page or a form here.
USER_PAGES = frozenset("sites.google.com docs.google.com drive.google.com forms.gle".split())
# Hosts used by everyone. One bad page on them must not block the whole host.
SHARED_HOSTS = frozenset("t.me wa.me ipfs.io googleapis.com amazonaws.com cloudfront.net dropbox.com".split())
GOV_WORDS = re.compile(
    r"passport|\bnid\b|e-?apostille|ministry|traffic fine|police|পাসপোর্ট|এনআইডি|মন্ত্রণালয়|সরকারি|জরিমানা", re.I)

_SECRET = r"(?:otp|pin|cvv|password|passcode|verification code|<OTP>|ওটিপি|পিন|পাসওয়ার্ড|গোপন কোড)"
# A warning such as "do not share your OTP" must never count as a request.
OTP_WARNING = re.compile(
    r"(?:do not|don'?t|never|not to)\s+(?:\w+\s+){0,3}?(?:share|tell|give|disclose|send)"
    r"|(?:শেয়ার|প্রকাশ)\s*(?:করবেন|করিবেন|করুন)?\s*না|(?:বলবেন|দিবেন|দেবেন|জানাবেন)\s*না"
    r"|(?:share|bolben|diben|deben|janaben)\s*(?:korben)?\s*na\b", re.I)
OTP_REQUEST = re.compile(
    rf"\b(?:send|share|give|enter|provide|tell|reply with|submit)\b[^.\n।]{{0,30}}{_SECRET}"
    rf"|{_SECRET}[^.\n।]{{0,25}}(?:দিন|দিবেন|দেন|বলুন|পাঠান|জানান|শেয়ার করুন)"
    rf"|{_SECRET}[^.\n।]{{0,25}}\b(?:din|den|diben|bolun|pathan|janan|share korun)\b", re.I)

MESSAGE_RULES: list[tuple[str, str, re.Pattern]] = [
    ("ACCOUNT_THREAT", "medium", re.compile(
        r"\b(?:account|card|sim|wallet)\b[^.\n।]{0,40}\b(?:suspend|block|clos|deactivat|restrict|limited)\w*"
        r"|(?:একাউন্ট|অ্যাকাউন্ট|কার্ড|সিম)[^।\n]{0,40}(?:বন্ধ|ব্লক|স্থগিত)"
        r"|(?:account|card|sim)[^.\n]{0,40}\b(?:bondho|block hoye|off hoye)", re.I)),
    ("URGENCY", "medium", re.compile(
        r"\b(?:urgent|immediately|act now|final notice|last chance|within \w+ (?:hours?|minutes?)|expires? today)\b"
        r"|এখনই|এখনি|জরুরি|জরুরী|শেষ সুযোগ|ঘণ্টার মধ্যে|ঘন্টার মধ্যে"
        r"|\b(?:ekhoni|ekhuni|joruri|druto|taratari)\b", re.I)),
    ("PRIZE_LURE", "medium", re.compile(
        r"\b(?:you(?:'ve| have)? won|winner|lottery|jackpot|claim your|free gift)\b"
        r"|লটারি|পুরস্কার|জিতেছেন|বিজয়ী|\b(?:lottery|puroskar|jitechen)\b", re.I)),
    ("JOB_LURE", "medium", re.compile(
        r"\b(?:work from home|part[- ]?time job|daily income|earn (?:up to|daily))\b"
        r"|ঘরে বসে[^।\n]{0,20}আয়|পার্ট ?টাইম|\bghore bose\b", re.I)),
    ("PAYMENT_REQUEST", "medium", re.compile(
        r"\b(?:processing fee|registration fee|pay (?:the|a|your) (?:fine|fee)|send money to)\b"
        r"|টাকা পাঠান|সেন্ড মানি করুন|ফি জমা|জরিমানা পরিশোধ|\b(?:taka pathan|send money korun)\b", re.I)),
    ("MOVE_TO_CHAT", "medium", re.compile(
        r"\b(?:join|contact|message|add)\b[^.\n]{0,25}\b(?:telegram|whatsapp)\b|t\.me/|wa\.me/"
        r"|(?:টেলিগ্রাম|হোয়াটসঅ্যাপ)[^।\n]{0,25}(?:যোগ|যোগাযোগ|মেসেজ)", re.I)),
]

SCAM_TYPES: list[tuple[str, re.Pattern]] = [
    ("job", MESSAGE_RULES[3][2]),
    ("government_service", GOV_WORDS),
    ("prize", MESSAGE_RULES[2][2]),
    ("delivery", re.compile(r"\b(?:parcel|courier|delivery|shipment)\b|পার্সেল|কুরিয়ার|ডেলিভারি", re.I)),
    ("investment", re.compile(r"\b(?:invest|trading|crypto|profit|forex)\w*|বিনিয়োগ|মুনাফা", re.I)),
    ("account_block", re.compile(MESSAGE_RULES[0][2].pattern + "|" + OTP_REQUEST.pattern, re.I)),
]


def reason(code: str, strength: str, detail: str = "", direction: str = "raises", source: str = "rules") -> dict:
    return {"code": code, "strength": strength, "source": source, "direction": direction, "detail": detail}


def noisy_or(probs: list[float]) -> float:
    keep = 1.0
    for p in probs:
        keep *= 1.0 - p
    return 1.0 - keep


def rule_risk(reasons: list[dict]) -> float | None:
    """None when nothing fired: silence from the rules is not evidence of safety."""
    hits = [WEIGHTS[r["strength"]] for r in reasons if r["direction"] == "raises"]
    return noisy_or(hits) if hits else None


def classify_scam_type(text: str) -> str:
    return next((name for name, pat in SCAM_TYPES if pat.search(text)), "other")


def brands_in_text(text: str) -> list[str]:
    low = text.lower()
    return [n for n, b in BRANDS.items()
            if any(re.search(rf"\b{re.escape(w)}\b", low) if w.isascii() else w in low for w in b.words)]


def check_message(text: str) -> list[dict]:
    out = []
    m = OTP_REQUEST.search(text)
    warned = OTP_WARNING.search(text)
    # Judge the request on the text left after the warning phrase, so adding a fake warning does not hide a request.
    if warned and m:
        m = OTP_REQUEST.search(text[:warned.start()] + " . " + text[warned.end():])
    if m:
        out.append(reason("OTP_REQUEST", "strong", m.group(0).strip()))
    elif warned:
        out.append(reason("OTP_WARNING", "medium", warned.group(0).strip(), "lowers"))
    for code, strength, pat in MESSAGE_RULES:
        hit = pat.search(text)
        if hit:
            out.append(reason(code, strength, hit.group(0).strip()))
    return out


def _edit_distance_at_most_1(a: str, b: str) -> bool:
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) > len(b):
        a, b = b, a
    i = 0
    while i < len(a) and a[i] == b[i]:
        i += 1
    return a[i + 1:] == b[i + 1:] if len(a) == len(b) else a[i:] == b[i + 1:]


def is_gov(link: Link) -> bool:
    return link.suffix == "gov.bd" or link.registered == "gov.bd"


def is_official(link: Link) -> bool:
    return (link.registered in OFFICIAL_DOMAINS and link.host not in USER_PAGES) or is_gov(link)


def blockable(link: Link) -> bool:
    """May this host go on the threat list without blocking innocent pages?"""
    shared = link.registered in SHORTENERS or link.registered in SHARED_HOSTS
    return not (is_official(link) or shared or link.host == "" or link.host in FREE_HOSTING
                or link.host in USER_PAGES)


def brand_in_host(link: Link) -> tuple[str, bool] | None:
    """(brand, exact) if the address names a brand that does not own it."""
    if link.is_ip or is_official(link) or link.host in USER_PAGES:
        return None
    host = skeleton(link.host)
    tokens = [t for t in re.split(r"[.-]", host) if t]
    for name, b in BRANDS.items():
        for w in b.host_words:
            if w in host.replace("-", ""):
                return name, True
            if len(w) >= 5 and any(_edit_distance_at_most_1(t, w) for t in tokens):
                return name, False
    return None


def check_link(link: Link, text: str = "") -> list[dict]:
    if is_official(link) and not link.non_ascii:
        return [reason("OFFICIAL_DOMAIN", "medium", link.registered, "lowers")]
    out = [reason("DISGUISED_ADDRESS", "strong", link.host)] if link.disguised else []
    host = link.host
    if link.is_ip:
        out.append(reason("IP_ADDRESS_LINK", "strong", host))
    if re.search(r"gov[-.]?bd|bd[-.]?gov", host):
        out.append(reason("GOV_BD_OUTSIDE_GOV", "strong", host))
    if link.non_ascii or link.punycode:
        out.append(reason("LOOKALIKE_CHARACTERS", "strong", host))
    named = brand_in_host(link)
    if named:
        out.append(reason("BRAND_IN_ADDRESS" if named[1] else "LOOKALIKE_BRAND", "strong", f"{named[0]}: {host}"))
    else:
        claimed = [b for b in brands_in_text(text) if b not in CHANNEL_BRANDS]
        if claimed:
            out.append(reason("SENDER_DOMAIN_MISMATCH", "medium", f"{claimed[0]}: {host}"))
        elif GOV_WORDS.search(text):
            out.append(reason("GOV_CLAIM_MISMATCH", "medium", host))
    if link.registered in SHORTENERS:
        out.append(reason("SHORTENED_LINK", "weak", host))
    if link.registered in FREE_HOSTING or link.host in USER_PAGES:
        out.append(reason("FREE_HOSTING", "weak", link.host if link.host in USER_PAGES else link.registered))
    if link.suffix.split(".")[-1] in RISKY_TLDS:
        out.append(reason("RISKY_ENDING", "weak", "." + link.suffix))
    if re.search(r"login|verify|secure|update|confirm|kyc|wallet|otp|reward|bonus", link.path, re.I):
        out.append(reason("SENSITIVE_PATH", "weak", link.path[:60]))
    return out
