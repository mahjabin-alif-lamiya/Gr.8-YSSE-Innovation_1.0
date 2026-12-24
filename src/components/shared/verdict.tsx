"use client";

import { CircleCheck, OctagonAlert, TriangleAlert, UserSearch } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { VERDICT } from "@/constants/labels";
import { cn } from "@/lib/utils";
import type { Verdict } from "@/schemas/api";

export const VERDICT_STYLE = {
  high_risk: { icon: OctagonAlert, text: "text-high", border: "border-high", fill: "bg-high" },
  suspicious: { icon: TriangleAlert, text: "text-suspicious", border: "border-suspicious", fill: "bg-suspicious" },
  needs_review: { icon: UserSearch, text: "text-review", border: "border-review", fill: "bg-review" },
  low_risk: { icon: CircleCheck, text: "text-low", border: "border-low", fill: "bg-low" },
} as const;

export function VerdictTag({ verdict, className }: { verdict: Verdict; className?: string }) {
  const { t } = useLanguage();
  const { icon: Icon, text } = VERDICT_STYLE[verdict];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap font-semibold", className)}>
      <Icon className={cn("size-[1.15em]", text)} aria-hidden />
      {t(...VERDICT[verdict].name)}
    </span>
  );
}

/** Position on the 0-100 scale, with the two verdict lines marked. */
export function ScoreScale({ score, verdict }: { score: number; verdict: Verdict }) {
  const { t, num } = useLanguage();
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-muted-foreground">{t("ঝুঁকির স্কোর", "Risk score")}</span>
        <span className="text-xl font-bold tabular-nums">
          {num(score)}
          <span className="text-sm font-normal text-muted-foreground"> / {num(100)}</span>
        </span>
      </div>
      <div className="relative mt-1 h-2 rounded-full bg-muted" aria-hidden>
        <div className={cn("h-full rounded-full", VERDICT_STYLE[verdict].fill)} style={{ width: `${Math.max(score, 2)}%` }} />
        {[40, 70].map((x) => (
          <span key={x} className="absolute -top-0.5 h-3 w-0.5 bg-foreground/60" style={{ left: `${x}%` }} />
        ))}
      </div>
      <div className="relative mt-1 h-5 text-xs text-muted-foreground" aria-hidden>
        <span className="absolute -translate-x-1/2" style={{ left: "40%" }}>{num(40)}</span>
        <span className="absolute -translate-x-1/2" style={{ left: "70%" }}>{num(70)}</span>
      </div>
    </div>
  );
}
