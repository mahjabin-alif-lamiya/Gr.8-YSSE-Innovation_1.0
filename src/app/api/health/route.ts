export const dynamic = "force-dynamic";

/** For the host's health check and the deploy workflow, which waits until `commit` is the one it pushed. */
export async function GET() {
  const commit = process.env.RENDER_GIT_COMMIT ?? null;
  try {
    const upstream = await fetch(`${process.env.BACKEND_URL ?? "http://127.0.0.1:8000"}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return Response.json({ ...(await upstream.json()), commit }, { status: upstream.status });
  } catch {
    return Response.json({ status: "down", commit }, { status: 503 });
  }
}
