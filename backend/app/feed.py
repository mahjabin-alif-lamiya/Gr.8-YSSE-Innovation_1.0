"""Threat feed download. Run `python -m app.feed` once, or set FEED_URL to let the API refresh it every 12 hours.

Links submitted by users are never opened. The only other outgoing request is the assistant's call to Google.
"""
from __future__ import annotations

import asyncio
import logging
import urllib.request

from . import config
from .db import SessionLocal, create_tables, import_feed

log = logging.getLogger("sentinel.feed")
DEFAULT_URL = "https://openphish.com/feed.txt"
MAX_BYTES = 20_000_000


def refresh(url: str) -> int:
    if not url.startswith("https://"):
        raise ValueError("FEED_URL must start with https://")
    request = urllib.request.Request(url, headers={"User-Agent": "threat-feed-client"})
    with urllib.request.urlopen(request, timeout=20) as r:
        data = r.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("Feed is larger than expected")
    with SessionLocal.begin() as db:
        return import_feed(db, data.decode("utf-8", "ignore").splitlines(), "feed")


async def refresh_forever(url: str) -> None:
    while True:
        wait = config.FEED_HOURS * 3600
        try:
            log.info("Threat feed: %d hosts", await asyncio.to_thread(refresh, url))
        except Exception as exc:  # a dead feed must never stop the API
            log.warning("Threat feed not refreshed: %s", exc)
            wait = 300
        await asyncio.sleep(wait)


if __name__ == "__main__":
    create_tables()
    print(refresh(config.FEED_URL or DEFAULT_URL), "hosts imported")
