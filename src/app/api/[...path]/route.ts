import type { NextRequest } from "next/server";

// The browser talks to Next.js only. This is the complete list of backend calls it can reach.
const ALLOWED: Record<string, RegExp> = {
  GET: /^(metrics|stats|alerts|campaigns|auth\/me)$/,
  POST: /^(analyze|reports|campaigns\/resolve|auth\/login|auth\/logout)$/,
  PATCH: /^alerts\/[0-9a-f]{32}$/,
};
const MAX_BODY = 64 * 1024;

const fail = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

async function forward(request: NextRequest, ctx: RouteContext<"/api/[...path]">) {
  const path = (await ctx.params).path.join("/");
  if (!ALLOWED[request.method]?.test(path)) return fail(404, "NOT_FOUND", "Unknown address.");

  const headers = new Headers({ Accept: "application/json" });
  const cookie = request.cookies.get("sentinel_session");
  if (cookie) headers.set("Cookie", `sentinel_session=${cookie.value}`);
  if (process.env.BACKEND_PROXY_KEY) {
    headers.set("X-Proxy-Key", process.env.BACKEND_PROXY_KEY);
    // Behind a CDN the last forwarded entry is the CDN itself. CLIENT_IP_HEADER names the header the CDN sets.
    const named = process.env.CLIENT_IP_HEADER && request.headers.get(process.env.CLIENT_IP_HEADER);
    headers.set("X-Forwarded-For", named || (request.headers.get("x-forwarded-for") ?? ""));
  }
  let body: string | undefined;
  if (request.method !== "GET") {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return fail(413, "TOO_LARGE", "The request is too large.");
    body = await request.text();
    if (body.length > MAX_BODY) return fail(413, "TOO_LARGE", "The request is too large.");
    headers.set("Content-Type", request.headers.get("content-type") ?? "");
  }

  const base = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";
  try {
    const upstream = await fetch(`${base}/api/v1/${path}${request.nextUrl.search}`, {
      method: request.method, headers, body, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(60_000),
    });
    const out = new Headers({ "Cache-Control": "no-store" });
    for (const name of ["content-type", "retry-after", "x-request-id"]) {
      const value = upstream.headers.get(name);
      if (value) out.set(name, value);
    }
    for (const value of upstream.headers.getSetCookie()) out.append("Set-Cookie", value);
    return new Response(upstream.status === 204 ? null : await upstream.text(), { status: upstream.status, headers: out });
  } catch {
    return fail(502, "BACKEND_DOWN", "The analysis service cannot be reached.");
  }
}

export { forward as GET, forward as PATCH, forward as POST };
