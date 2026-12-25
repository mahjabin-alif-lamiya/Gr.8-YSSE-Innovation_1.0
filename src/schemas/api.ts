import { z } from "zod";

export const MAX_CHARS = 5000;

const strength = z.enum(["strong", "medium", "weak"]);
export const verdictSchema = z.enum(["low_risk", "suspicious", "high_risk", "needs_review"]);

const resultFields = {
  score: z.number(),
  verdict: verdictSchema,
  scam_type: z.string(),
  model_version: z.string(),
  conflict: z.boolean(),
  masked_text: z.string(),
  highlights: z.array(z.object({ start: z.number(), end: z.number(), strength })),
  detectors: z.array(
    z.object({
      name: z.string(),
      risk: z.number().nullable(),
      status: z.enum(["ok", "unavailable", "error", "not_applicable"]),
    }),
  ),
  reasons: z.array(
    z.object({
      code: z.string(),
      strength,
      source: z.string(),
      direction: z.enum(["raises", "lowers", "neutral"]),
      detail: z.string(),
    }),
  ),
  links: z.array(z.object({ display: z.string(), domain: z.string(), risk: z.number().nullable() })),
};

export const analysisSchema = z.object({
  ...resultFields,
  id: z.string().nullable(),
  saved: z.boolean(),
  advice_codes: z.array(z.string()),
});

export const decisionSchema = z.enum(["confirmed_scam", "false_alarm", "unclear"]);

export const alertSchema = z.object({
  id: z.string(),
  status: z.enum(["open", "resolved"]),
  decision: decisionSchema.nullable(),
  note: z.string(),
  created_at: z.string(),
  report_count: z.number(),
  reports: z.array(z.object({ reason: z.string(), comment: z.string(), created_at: z.string() })).default([]),
  analysis: z.object({ ...resultFields, id: z.string() }),
});

export const campaignSchema = z.object({
  alert_ids: z.array(z.string()),
  count: z.number(),
  sample: z.string(),
  verdict: verdictSchema,
  scam_type: z.string(),
  hosts: z.array(z.string()),
  first_seen: z.string(),
  last_seen: z.string(),
});

export const statsSchema = z.object({
  days: z.number(),
  total: z.number(),
  by_verdict: z.partialRecord(verdictSchema, z.number()),
  by_scam_type: z.record(z.string(), z.number()),
  by_day: z.array(
    z.object({
      date: z.string(),
      low_risk: z.number().default(0),
      needs_review: z.number().default(0),
      suspicious: z.number().default(0),
      high_risk: z.number().default(0),
    }),
  ),
  open_alerts: z.number(),
  blocklist_size: z.number(),
});

const scores = z.object({
  n: z.number(),
  tp: z.number(),
  fp: z.number(),
  fn: z.number(),
  tn: z.number(),
  precision: z.number().nullable(),
  recall: z.number().nullable(),
  f1: z.number().nullable(),
  fpr: z.number().nullable(),
});

export const metricsSchema = z.object({
  model_version: z.string(),
  evaluated_at: z.string(),
  note: z.string().optional(),
  link_shortcut_check: scores.optional(),
  exact_duplicates_in_source: z.record(z.string(), z.number()).optional(),
  link_model: z.object({ at_fpr_cap: scores }),
  systems: z.object({
    rules_only: scores,
    text_model_only: scores,
    full_system: z.object({ warned: scores, high_risk: scores }),
  }),
  unseen_scam_type: z.record(z.string(), z.object({ n: z.number(), recall: z.number(), rules_recall: z.number() })),
  fresh_links: z
    .object({ source: z.string(), collected: z.string(), n: z.number(), recall_score_at_least_40: z.number().nullable() })
    .optional(),
  edit_test: z
    .object({ n: z.number(), original: z.number() })
    .catchall(z.object({ recall: z.number(), drop_points: z.number() })),
  handwritten_check: z.object({ all: scores }).optional(),
  latency_ms: z.object({ n: z.number(), p50: z.number(), p95: z.number() }).optional(),
});

export type Analysis = z.infer<typeof analysisSchema>;
export type ResultFields = z.infer<typeof alertSchema>["analysis"];
export type Verdict = z.infer<typeof verdictSchema>;
export type AlertCase = z.infer<typeof alertSchema>;
export type Decision = z.infer<typeof decisionSchema>;
export type Campaign = z.infer<typeof campaignSchema>;
export type Stats = z.infer<typeof statsSchema>;
export type Metrics = z.infer<typeof metricsSchema>;
export type Scores = z.infer<typeof scores>;
export const accountSchema = z.object({ email: z.string(), created_at: z.string() });
export const historyListSchema = z.object({ total: z.number(), items: z.array(z.object({ id:z.string(), created_at:z.string(), input_type:z.string(), masked_text:z.string(), score:z.number(), verdict:verdictSchema, scam_type:z.string() })) });
export const historyDetailSchema = z.object({ id:z.string(), created_at:z.string(), input_type:z.string(), ...resultFields });
export const assistantStatusSchema = z.object({ available: z.boolean() });
export const assistantResponseSchema = z.object({ reply:z.string(), refused:z.boolean() });
export type Account = z.infer<typeof accountSchema>;
export type HistoryItem = z.infer<typeof historyListSchema>["items"][number];
export type HistoryDetail = z.infer<typeof historyDetailSchema>;
