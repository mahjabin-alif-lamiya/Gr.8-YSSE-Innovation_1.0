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
  GET: /^(metrics|stats|alerts|campaigns|auth\/me)$/,
  POST: /^(analyze|reports|campaigns\/resolve|auth\/login|auth\/logout)$/,
  PATCH: /^alerts\/[0-9a-f]{32}$/,
};

export function isAllowedProxyPath(method: string, path: string): boolean {
  return Boolean(ALLOWED[method]?.test(path));
}

export function proxyError(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}
