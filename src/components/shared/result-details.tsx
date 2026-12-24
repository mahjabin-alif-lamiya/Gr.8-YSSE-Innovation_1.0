"use client";

import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { DETECTOR, FEATURE, REASON, SCAM_TYPE, STATUS, STRENGTH } from "@/constants/labels";
import { cn } from "@/lib/utils";
import type { ResultFields } from "@/schemas/api";

const MARK = {
  strong: "decoration-4 bg-high/20 decoration-high",
  medium: "decoration-2 bg-high/10 decoration-high",
  weak: "decoration-1 bg-high/5 decoration-dotted decoration-high",
};

/** The masked message as the system read it, with the words that raised the risk underlined. */
export function MarkedMessage({ result }: { result: Pick<ResultFields, "masked_text" | "highlights"> }) {
  // The backend counts Unicode characters. A plain JS string counts emoji twice.
  const chars = Array.from(result.masked_text);
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const h of result.highlights) {
    if (h.start < at) continue;
    parts.push(chars.slice(at, h.start).join(""));
    parts.push(
      <mark key={h.start} className={cn("rounded-sm px-0.5 text-inherit underline underline-offset-4", MARK[h.strength])}>
        {chars.slice(h.start, h.end).join("")}
      </mark>,
    );
    at = h.end;
  }
  parts.push(chars.slice(at).join(""));
  return (
    <p className="rounded-2xl rounded-bl-sm bg-muted px-4 py-3 text-lg leading-relaxed break-words whitespace-pre-wrap">{parts}</p>
  );
}

type Reason = ResultFields["reasons"][number];

/** One row per sign. The backend sorts strongest first, so the first row's strength stands for the group. */
function group(reasons: Reason[]) {
  const rows = new Map<string, Reason & { details: string[] }>();
  for (const r of reasons) {
    const row = rows.get(r.code) ?? { ...r, details: [] };
    if (r.detail && !row.details.includes(r.detail)) row.details.push(r.detail);
    rows.set(r.code, row);
  }
  return [...rows.values()];
}

export function Reasons({ reasons }: { reasons: ResultFields["reasons"] }) {
  const { t, label } = useLanguage();
  const groups = [
    ["raises", t("ঝুঁকি বাড়িয়েছে", "Raised the risk"), ArrowUp, "text-high"],
    ["lowers", t("ঝুঁকি কমিয়েছে", "Lowered the risk"), ArrowDown, "text-low"],
    ["neutral", t("নজরে রাখার মতো", "Worth noting"), Minus, "text-review"],
  ] as const;
  if (!reasons.length) return <p className="text-muted-foreground">{t("আলাদা করে বলার মতো কোনো লক্ষণ নেই।", "No specific signs were found.")}</p>;
  return (
    <div className="space-y-5">
      {groups.map(([direction, title, Icon, color]) => {
        const items = group(reasons.filter((r) => r.direction === direction));
        if (!items.length) return null;
        return (
          <section key={direction}>
            <h3 className="mb-2 flex items-center gap-1.5 font-semibold">
              <Icon className={cn("size-4", color)} aria-hidden /> {title}
            </h3>
            <ul className="divide-y border-y">
              {items.map((r) => (
                <li key={r.code} className="grid grid-cols-[1fr_auto] gap-x-4 py-2">
                  <span>
                    {label(REASON, r.code)}
                    {r.details.length > 0 && (
                      <span className="block text-sm break-words text-muted-foreground">
                        {r.details.map((d) => (r.code === "LINK_FEATURE" ? label(FEATURE, d) : r.code === "SIMILAR_TO_KNOWN_SCAM" ? label(SCAM_TYPE, d) : d)).join(", ")}
                      </span>
                    )}
                  </span>
                  <span className="text-right text-sm text-muted-foreground">
                    {label(STRENGTH, r.strength)}
                    <span className="block text-xs">{label(DETECTOR, r.source)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function Detectors({ detectors }: { detectors: ResultFields["detectors"] }) {
  const { t, num, label } = useLanguage();
  const bar = new Set(["rules", "text_model", "link_model"]);
  return (
    <ul className="space-y-2">
      {detectors.map((d) => (
        <li key={d.name} className="grid grid-cols-[minmax(0,1fr)_6rem_5rem] items-center gap-3 text-sm">
          <span>{label(DETECTOR, d.name)}</span>
          {d.risk !== null && bar.has(d.name) ? (
            <span className="h-1.5 rounded-full bg-muted" aria-hidden>
              <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(100 * d.risk, 3)}%` }} />
            </span>
          ) : (
            <span />
          )}
          <span className={cn("text-right tabular-nums", d.status !== "ok" && "text-muted-foreground")}>
            {d.status !== "ok"
              ? label(STATUS, d.status)
              : d.risk === null
                ? d.name === "rules" ? t("কিছু মেলেনি", "No match") : t("দেখা হয়েছে", "Checked")
                : num(100 * d.risk)}
          </span>
        </li>
      ))}
    </ul>
  );
}
