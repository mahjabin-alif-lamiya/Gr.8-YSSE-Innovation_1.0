import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedProxyPath, proxyError, trustedClientIp } from "./proxy.ts";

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

test("returns a stable backend failure error shape", async () => {
  const response = proxyError(502, "BACKEND_DOWN", "The analysis service cannot be reached.");
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: { code: "BACKEND_DOWN", message: "The analysis service cannot be reached." } });
});
