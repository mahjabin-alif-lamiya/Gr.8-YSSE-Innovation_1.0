import assert from "node:assert/strict";
import { once } from "node:events";
import http from "node:http";
import { spawn } from "node:child_process";
import test, { after, before } from "node:test";

const backend = http.createServer((request, response) => {
  const body = [];
  request.on("data", (chunk) => body.push(chunk));
  request.on("end", () => {
    const path = new URL(request.url, "http://127.0.0.1").pathname;
    if (path.endsWith("/metrics") || path.endsWith("/stats")) {
      response.writeHead(401, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { code: "LOGIN_REQUIRED", message: "Sign in." } }));
      return;
    }
    if (path.endsWith("/campaigns")) {
      response.writeHead(200, { "content-type": "application/json" });
      response.end("not-json");
      return;
    }
    response.writeHead(200, {
      "content-type": "application/json",
      "set-cookie": ["sentinel_session=refreshed; HttpOnly; SameSite=Strict", "sentinel_account=new; HttpOnly; SameSite=Strict"],
    });
    response.end(JSON.stringify({
      cookie: request.headers.cookie ?? null,
      proxyKey: request.headers["x-proxy-key"] ?? null,
      forwarded: request.headers["x-forwarded-for"] ?? null,
      body: Buffer.concat(body).toString(),
    }));
  });
});

let next;
let base;

before(async () => {
  backend.listen(0, "127.0.0.1");
  await once(backend, "listening");
  const port = backend.address().port;
  const nextPort = 3107;
  next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(nextPort)], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(nextPort), BACKEND_URL: `http://127.0.0.1:${port}`, BACKEND_PROXY_KEY: "proxy-test", CLIENT_IP_HEADER: "cf-connecting-ip" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  base = `http://127.0.0.1:${nextPort}`;
  for (let i = 0; i < 30; i += 1) {
    try { if ((await fetch(`${base}/api/health`)).status) return; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Next.js did not start");
});

after(() => { next?.kill(); backend.close(); });

test("forwards only the session, proxy key, and configured edge IP", async () => {
  const response = await fetch(`${base}/api/analyze`, {
    method: "POST",
    headers: { cookie: "sentinel_session=original", "cf-connecting-ip": "203.0.113.4", "x-forwarded-for": "198.51.100.9", "content-type": "application/json" },
    body: JSON.stringify({ text: "safe fixture" }),
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.cookie, "sentinel_session=original");
  assert.equal(data.proxyKey, "proxy-test");
  assert.equal(data.forwarded, "203.0.113.4");
});

test("carries the account cookie both ways, forwards DELETE and refuses other websites", async () => {
  const response = await fetch(`${base}/api/history/${"a".repeat(32)}`, {
    method: "DELETE", headers: { cookie: "theme=dark; sentinel_account=mine; sentinel_session=admin" },
  });
  assert.equal((await response.json()).cookie, "sentinel_session=admin; sentinel_account=mine");
  assert.equal(response.headers.getSetCookie().length, 2);
  const cross = await fetch(`${base}/api/account/login`, { method: "POST", body: "{}", headers: { "sec-fetch-site": "cross-site" } });
  assert.equal(cross.status, 403);
});

test("preserves upstream cookies and unauthorized responses", async () => {
  const ok = await fetch(`${base}/api/analyze`, { method: "POST", body: "{}" });
  assert.match(ok.headers.get("set-cookie") ?? "", /sentinel_session=refreshed/);
  const response = await fetch(`${base}/api/metrics`);
  assert.equal(response.status, 401);
  const admin = await fetch(`${base}/api/stats`);
  assert.equal(admin.status, 401);
});

test("returns a bad-response body unchanged for the client validator", async () => {
  const response = await fetch(`${base}/api/campaigns`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "not-json");
});

test("rejects unsupported routes and oversized requests before the backend", async () => {
  assert.equal((await fetch(`${base}/api/docs`)).status, 404);
  const response = await fetch(`${base}/api/analyze`, { method: "POST", body: new Uint8Array(64 * 1024 + 1) });
  assert.equal(response.status, 413);
});
