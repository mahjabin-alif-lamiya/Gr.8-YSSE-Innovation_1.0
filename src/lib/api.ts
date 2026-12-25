import { z } from "zod";
import {
  alertSchema, analysisSchema, campaignSchema, metricsSchema, statsSchema, type Decision,
} from "@/schemas/api";
import { accountSchema, historyListSchema, historyDetailSchema, assistantStatusSchema, assistantResponseSchema } from "@/schemas/api";

export class ApiError extends Error {
  constructor(public code: string, public status: number) {
    super(code);
  }
}

const errorSchema = z.object({ error: z.object({ code: z.string() }) });

async function call<T>(path: string, schema: z.ZodType<T> | null, init?: { method: string; body?: unknown }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method: init?.method ?? "GET",
      headers: init?.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("OFFLINE", 0);
  }
  const data: unknown = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  if (!response.ok) {
    const parsed = errorSchema.safeParse(data);
    throw new ApiError(parsed.success ? parsed.data.error.code : "ERROR", response.status);
  }
  if (!schema) return undefined as T;
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ApiError("BAD_RESPONSE", response.status);
  return parsed.data;
}

const userSchema = z.object({ email: z.string() });

export const api = {
  analyze: (text: string, save = true) => call("analyze", analysisSchema, { method: "POST", body: { text, save } }),
  report: (analysis_id: string, reason: string, comment: string) =>
    call("reports", z.object({ id: z.string() }), { method: "POST", body: { analysis_id, reason, comment } }),
  metrics: () => call("metrics", metricsSchema),
  me: () => call("auth/me", userSchema),
  login: (email: string, password: string) => call("auth/login", userSchema, { method: "POST", body: { email, password } }),
  logout: () => call<void>("auth/logout", null, { method: "POST", body: {} }),
  stats: () => call("stats", statsSchema),
  alerts: (status: "open" | "resolved") => call(`alerts?status=${status}&limit=100`, z.array(alertSchema)),
  campaigns: () => call("campaigns", z.array(campaignSchema)),
  resolveCampaign: (alert_ids: string[], decision: Decision) =>
    call("campaigns/resolve", z.object({ resolved: z.number() }), { method: "POST", body: { alert_ids, decision } }),
  resolve: (id: string, decision: Decision, note: string) =>
    call(`alerts/${id}`, alertSchema, { method: "PATCH", body: { decision, note } }),
  accountMe: () => call("account/me", accountSchema),
  accountLogin: (email: string, password: string) => call("account/login", accountSchema, { method:"POST", body:{email,password} }),
  accountRegister: (email: string, password: string) => call("account/register", accountSchema, { method:"POST", body:{email,password} }),
  accountLogout: () => call<void>("account/logout", null, { method:"POST" }),
  saveHistory: (analysis_id: string) => call("history", historyDetailSchema, { method:"POST", body:{analysis_id} }),
  history: (limit=20, offset=0) => call(`history?limit=${limit}&offset=${offset}`, historyListSchema),
  historyDetail: (id: string) => call(`history/${id}`, historyDetailSchema),
  deleteHistory: (id: string) => call<void>(`history/${id}`, null, { method:"DELETE" }),
  assistantStatus: () => call("assistant/status", assistantStatusSchema),
  assistantChat: (body: {message:string; language:"bn"|"en"; consent:boolean; analysis_id?:string; history:Array<{role:"user"|"assistant";text:string}>}) => call("assistant/chat", assistantResponseSchema, { method:"POST", body }),
};
