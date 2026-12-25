import type { NextRequest } from "next/server";
import { isAllowedProxyPath, isCrossSite, proxyError, SESSION_COOKIES, trustedClientIp } from "@/lib/proxy";

// The browser talks to Next.js only. This is the complete list of backend calls it can reach.
const MAX_BODY = 64 * 1024;

async function forward(request: NextRequest, ctx: RouteContext<"/api/[...path]">) {
  const path = (await ctx.params).path.join("/");
  if (!isAllowedProxyPath(request.method, path)) return proxyError(404, "NOT_FOUND", "Unknown address.");
  if (isCrossSite(request.method, request.headers)) return proxyError(403, "CROSS_SITE", "This request came from another website.");

  const headers = new Headers({ Accept: "application/json" });
  const cookies = SESSION_COOKIES.map((name) => request.cookies.get(name)).filter((c) => c !== undefined);
  if (cookies.length) headers.set("Cookie", cookies.map((c) => `${c.name}=${c.value}`).join("; "));
  if (process.env.BACKEND_PROXY_KEY) {
    headers.set("X-Proxy-Key", process.env.BACKEND_PROXY_KEY);
    // Only trust an explicitly configured edge header. Never fall back to a client-controlled forwarding header.
    const clientIp = trustedClientIp(request.headers, process.env.CLIENT_IP_HEADER);
    if (clientIp) headers.set("X-Forwarded-For", clientIp);
  }
  let body: string | undefined;
  if (request.method !== "GET") {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return proxyError(413, "TOO_LARGE", "The request is too large.");
    body = await request.text();
    if (body.length > MAX_BODY) return proxyError(413, "TOO_LARGE", "The request is too large.");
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
    const setCookies = upstream.headers.getSetCookie();
    if (setCookies.length) {
      for (const value of setCookies) out.append("Set-Cookie", value);
    } else {
      const setCookie = upstream.headers.get("set-cookie");
      if (setCookie) out.append("Set-Cookie", setCookie);
    }
    return new Response(upstream.status === 204 ? null : await upstream.text(), { status: upstream.status, headers: out });
  } catch {
    return proxyError(502, "BACKEND_DOWN", "The analysis service cannot be reached.");
  }
}

export { forward as DELETE, forward as GET, forward as PATCH, forward as POST };
