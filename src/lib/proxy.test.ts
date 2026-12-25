import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedProxyPath, isCrossSite, proxyError, trustedClientIp } from "./proxy.ts";

test("does not trust arbitrary x-forwarded-for without an explicit boundary header", () => {
  const headers = new Headers({ "x-forwarded-for": "198.51.100.10" });
  assert.equal(trustedClientIp(headers), null);
});

test("uses only the explicitly configured edge header", () => {
  const headers = new Headers({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.10" });
  assert.equal(trustedClientIp(headers, "cf-connecting-ip"), "203.0.113.7");
  assert.equal(trustedClientIp(headers, "x-real-ip"), null);
});

test("rejects empty configured values and trims trusted values", () => {
  assert.equal(trustedClientIp(new Headers({ "cf-connecting-ip": "   " }), "cf-connecting-ip"), null);
  assert.equal(trustedClientIp(new Headers({ "cf-connecting-ip": " 203.0.113.8 " }), " cf-connecting-ip "), "203.0.113.8");
});

test("keeps unsupported proxy routes outside the allowlist", () => {
  assert.equal(isAllowedProxyPath("GET", "docs"), false);
  assert.equal(isAllowedProxyPath("POST", "admin/users"), false);
  assert.equal(isAllowedProxyPath("GET", "metrics"), true);
  assert.equal(isAllowedProxyPath("PATCH", `alerts/${"a".repeat(32)}`), true);
});

test("allows the account, history and assistant routes with their methods only", () => {
  const id = "a".repeat(32);
  for (const [method, path] of [["POST", "account/register"], ["POST", "account/login"], ["POST", "account/logout"], ["GET", "account/me"],
    ["GET", "history"], ["POST", "history"], ["GET", `history/${id}`], ["DELETE", `history/${id}`], ["GET", "assistant/status"], ["POST", "assistant/chat"]]) {
    assert.equal(isAllowedProxyPath(method, path), true, `${method} ${path}`);
  }
  for (const [method, path] of [["DELETE", "history"], ["DELETE", `alerts/${id}`], ["GET", "history/1"], ["GET", "account/register"], ["POST", `history/${id}/x`]]) {
    assert.equal(isAllowedProxyPath(method, path), false, `${method} ${path}`);
  }
});

test("refuses changes started by another website", () => {
  const from = (h: Record<string, string>) => isCrossSite("POST", new Headers(h));
  assert.equal(from({ "sec-fetch-site": "same-origin" }), false);
  assert.equal(from({ "sec-fetch-site": "cross-site" }), true);
  assert.equal(from({ "sec-fetch-site": "same-site" }), true);
  assert.equal(from({ origin: "https://a.example", host: "a.example" }), false);
  assert.equal(from({ origin: "https://b.example", host: "a.example" }), true);
  assert.equal(from({ origin: "null", host: "a.example" }), true);
  assert.equal(from({}), false);
  assert.equal(isCrossSite("GET", new Headers({ "sec-fetch-site": "cross-site" })), false);
});

test("returns a stable backend failure error shape", async () => {
  const response = proxyError(502, "BACKEND_DOWN", "The analysis service cannot be reached.");
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: { code: "BACKEND_DOWN", message: "The analysis service cannot be reached." } });
});
