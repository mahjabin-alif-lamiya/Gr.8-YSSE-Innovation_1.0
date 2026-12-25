"""Mixed load for the memory check: many visitors checking messages while others sign up. Usage: load.py <site>

The site must run with CLIENT_IP_HEADER=x-ci-visitor, so that every request counts as another visitor.
"""
import json
import sys
import urllib.error
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

site, checks, signups = sys.argv[1], 1500, 60


def call(i):
    if i % (checks // signups):
        path, body = "analyze", {"text": f"Customer {i}: your bKash account will be blocked. Send your PIN now http://site{i}-verify.xyz/a " + "please " * (i % 500)}
    else:
        path, body = "account/register", {"email": f"load{i}@example.test", "password": "load test phrase"}
    request = urllib.request.Request(f"{site}/api/{path}", json.dumps(body).encode(), {
        "content-type": "application/json", "x-ci-visitor": f"10.{i >> 8 & 255}.{i & 255}.1"})
    try:
        with urllib.request.urlopen(request, timeout=90) as r:
            return path, r.status
    except urllib.error.HTTPError as exc:
        return path, exc.code


with ThreadPoolExecutor(20) as pool:
    seen = Counter(pool.map(call, range(checks)))
print(dict(seen))
assert set(seen) == {("analyze", 200), ("account/register", 201)}, "a request failed under load"
