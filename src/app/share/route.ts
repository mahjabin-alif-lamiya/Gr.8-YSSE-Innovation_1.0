import { SHARED_KEY } from "@/lib/shared";
import { MAX_CHARS } from "@/schemas/api";

const MAX_BODY = 128 * 1024;

/** Android's Share menu posts here. The page hands the text to the Analyze page through the phone's own storage. */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return new Response("Too large", { status: 413 });
  let text = "";
  try {
    const form = await request.formData();
    const parts = ["text", "url"].map((k) => form.get(k)).filter((v): v is string => typeof v === "string" && v.trim() !== "");
    // Many apps put the link in both fields.
    text = [...new Set(parts)].filter((p, i, all) => !all.some((q, j) => j !== i && q.includes(p))).join("\n").slice(0, MAX_CHARS);
  } catch {
    /* An unreadable share opens an empty Analyze page. */
  }
  // "<" is escaped so that a shared "</script>" stays plain text.
  const safe = JSON.stringify(text).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>SentinelAI</title><script>try{sessionStorage.setItem("${SHARED_KEY}",${safe})}catch(e){}location.replace("/analyze")</script>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}

export function GET(request: Request) {
  return new Response(null, { status: 303, headers: { Location: new URL("/analyze", request.url).pathname } });
}
