/**
 * Selects the client address supplied by a trusted edge boundary.
 *
 * An absent configuration deliberately returns null: arbitrary client-supplied
 * forwarding headers must never become trusted rate-limit identity data.
 */
export function trustedClientIp(headers: Headers, configuredHeader = ""): string | null {
  const name = configuredHeader.trim();
  if (!name) return null;
  const value = headers.get(name)?.trim();
  return value || null;
}

const ALLOWED: Record<string, RegExp> = {
  GET: /^(metrics|stats|alerts|campaigns|auth\/me|account\/me|history(\/[0-9a-f]{32})?|assistant\/status)$/,
  POST: /^(analyze|reports|campaigns\/resolve|auth\/(login|logout)|account\/(register|login|logout)|history|assistant\/chat)$/,
  PATCH: /^alerts\/[0-9a-f]{32}$/,
  DELETE: /^history\/[0-9a-f]{32}$/,
};

export function isAllowedProxyPath(method: string, path: string): boolean {
  return Boolean(ALLOWED[method]?.test(path));
}

/** The administrator session and the ordinary user session. No other cookie reaches the backend. */
export const SESSION_COOKIES = ["sentinel_session", "sentinel_account"];

/**
 * True when another website started this request. Browsers set Sec-Fetch-Site and Origin themselves, so a page cannot
 * forge them. Programs without a browser send neither, and they hold no one's cookies.
 */
export function isCrossSite(method: string, headers: Headers): boolean {
  if (method === "GET") return false;
  const site = headers.get("sec-fetch-site");
  if (site) return site !== "same-origin" && site !== "none";
  const origin = headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== headers.get("host");
  } catch {
    return true;
  }
}

export function proxyError(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}
