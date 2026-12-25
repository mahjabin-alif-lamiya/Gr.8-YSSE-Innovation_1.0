"use client";

import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/providers/language-provider";
import { ScoreScale, VerdictTag } from "@/components/shared/verdict";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VERDICT } from "@/constants/labels";
import { api } from "@/lib/api";
import { SHARED_KEY } from "@/lib/shared";
import { MAX_CHARS, type Analysis } from "@/schemas/api";
import { Reveal } from "./reveal";

type State = {
  loading: boolean;
  error?: unknown;
  result?: Analysis;
  /** The exact message the visible result belongs to. */
  checked?: string;
};

/**
 * Compact quick scam check. Reuses the existing `api.analyze` workflow exactly
 * as /analyze does (same server-side detection, guest access, real results
 * only) — no detection logic is duplicated here.
 */
export function QuickCheck() {
  const { t, errorText } = useLanguage();
  const router = useRouter();
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ loading: false });

  async function check(message: string) {
    setState({ loading: true });
    try {
      setState({ loading: false, result: await api.analyze(message), checked: message });
    } catch (error) {
      setState({ loading: false, error });
    }
  }

  function openFullBreakdown() {
    // Hand the checked message to /analyze through the existing share channel,
    // so the full breakdown opens with the same text (it re-analyzes it there).
    if (state.checked) {
      try {
        sessionStorage.setItem(SHARED_KEY, state.checked);
      } catch {
        // Storage unavailable: /analyze still opens, just without prefill.
      }
    }
    router.push("/analyze");
  }

  const { result } = state;

  return (
    <section
      id="quick-check"
      className="bg-[#F1F7F5] px-6 py-16 sm:px-10 lg:px-8 lg:py-20 dark:bg-[#0C3038]"
    >
      <div className="mx-auto max-w-3xl">
        <Reveal className="text-center">
          <p className="text-sm font-bold tracking-[0.16em] text-[#0F766E] uppercase dark:text-[#5EEAD4]">
            {t("দ্রুত যাচাই", "Quick check")}
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            {t("দ্রুত স্ক্যাম চেক", "Quick Scam Check")}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            {t(
              "সন্দেহজনক মেসেজ বা লিংক এখানে পেস্ট করে সঙ্গে সঙ্গে যাচাই করুন — লগইন ছাড়াই।",
              "Paste a suspicious message or link and check it right away — no login needed.",
            )}
          </p>
        </Reveal>

        <Reveal className="mt-8" delay={120}>
          <form
            className="border-y border-primary/20 bg-card/80 p-5 sm:p-8"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim() && !state.loading) void check(text.trim());
            }}
          >
            <Label htmlFor="quick-message" className="text-sm font-medium text-muted-foreground">
              {t("সন্দেহজনক মেসেজ বা লিংক পেস্ট করুন", "Paste a suspicious message or link")}
            </Label>
            <Textarea
              id="quick-message"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MAX_CHARS}
              rows={3}
              className="mt-2 min-h-24 bg-background"
              aria-describedby="quick-help"
            />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button type="submit" size="lg" className="text-base" disabled={!text.trim() || state.loading}>
                {state.loading && <Loader2 className="animate-spin" aria-hidden />}
                {state.loading ? t("যাচাই হচ্ছে", "Checking") : t("যাচাই করুন", "Check")}
                {!state.loading && <ArrowRight aria-hidden />}
              </Button>
              <span id="quick-help" className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <ShieldCheck className="size-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden />
                {t("লগইন ছাড়াই যাচাই করা যায়", "Guest check — no login required")}
              </span>
              <span className="ml-auto text-sm text-muted-foreground tabular-nums">
                {Array.from(text).length} / {MAX_CHARS}
              </span>
            </div>

            <div aria-live="polite" className="mt-4">
              {state.error !== undefined && (
                <p role="alert" className="rounded-lg border border-destructive bg-card p-4 text-sm">
                  {errorText(state.error)}
                </p>
              )}

              {result && state.checked && (
                <div className="border-t border-border bg-background p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <VerdictTag verdict={result.verdict} />
                    <p className="text-sm text-muted-foreground">{t(...VERDICT[result.verdict].meaning)}</p>
                  </div>
                  <div className="mt-4 max-w-md">
                    <ScoreScale score={result.score} verdict={result.verdict} />
                  </div>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Button type="button" onClick={openFullBreakdown}>
                      {t("বিস্তারিত ফল দেখুন", "View full breakdown")}
                      <ArrowRight aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setState({ loading: false });
                        setText("");
                      }}
                    >
                      {t("নতুন মেসেজ যাচাই", "Check another")}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </form>
        </Reveal>
      </div>
    </section>
  );
}
