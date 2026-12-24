"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/components/providers/language-provider";
import { MarkedMessage } from "@/components/shared/result-details";
import { ScoreScale, VerdictTag } from "@/components/shared/verdict";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EXAMPLES } from "@/constants/examples";
import { REASON } from "@/constants/labels";
import { api } from "@/lib/api";
import { ATTACKS } from "@/lib/attacks";
import { MAX_CHARS, type Analysis } from "@/schemas/api";

type Pair = { before: Analysis; after: Analysis };
const codes = (r: Analysis) => new Set(r.reasons.filter((x) => x.direction === "raises").map((x) => x.code));

export function AttackLabView() {
  const { t, num, label, errorText } = useLanguage();
  const [original, setOriginal] = useState(EXAMPLES[0].text);
  const [edited, setEdited] = useState(EXAMPLES[0].text);
  const [state, setState] = useState<{ loading: boolean; error?: unknown; pair?: Pair }>({ loading: false });

  async function compare(after: string) {
    setState((s) => ({ ...s, loading: true, error: undefined }));
    try {
      const [a, b] = await Promise.all([api.analyze(original, false), api.analyze(after, false)]);
      setState({ loading: false, pair: { before: a, after: b } });
    } catch (error) {
      setState({ loading: false, error });
    }
  }

  const { pair } = state;
  const lost = pair ? [...codes(pair.before)].filter((c) => !codes(pair.after).has(c)) : [];
  const gained = pair ? [...codes(pair.after)].filter((c) => !codes(pair.before).has(c)) : [];
  const change = pair ? pair.after.score - pair.before.score : 0;

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold">{t("প্রতারকের মতো বদলে দেখুন", "Edit it the way a scammer would")}</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          {t("মেসেজে ছোট বদল আনুন, দেখুন স্কোর টেকে কি না। এখানকার কিছু সংরক্ষণ হয় না।", "Make a small change and see whether the score holds. Nothing here is saved.")}
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="original" className="text-base">{t("আসল মেসেজ", "Original")}</Label>
          <Textarea id="original" rows={5} maxLength={MAX_CHARS} value={original} className="min-h-32 bg-card text-lg md:text-lg"
            onChange={(e) => { setOriginal(e.target.value); setState({ loading: false }); }} />
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((e) => (
              <Button key={e.text} size="sm" variant="outline" onClick={() => { setOriginal(e.text); setEdited(e.text); setState({ loading: false }); }}>
                {t(...e.name)}
              </Button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="edited" className="text-base">{t("বদলানো মেসেজ", "Edited")}</Label>
          <Textarea id="edited" rows={5} maxLength={MAX_CHARS} value={edited} className="min-h-32 bg-card text-lg md:text-lg"
            onChange={(e) => { setEdited(e.target.value); setState({ loading: false }); }} />
          <div className="flex flex-wrap gap-2">
            {ATTACKS.map((a) => (
              <Button key={a.id} size="sm" variant="outline" disabled={!original.trim() || state.loading}
                onClick={() => { const next = a.apply(original); setEdited(next); void compare(next); }}>
                {t(...a.name)}
              </Button>
            ))}
          </div>
        </div>
      </div>
      <Button size="lg" className="text-base" disabled={state.loading || !original.trim() || !edited.trim()} onClick={() => compare(edited)}>
        {state.loading && <Loader2 className="animate-spin" aria-hidden />}
        {t("দুটো তুলনা করুন", "Compare both")}
      </Button>

      <div aria-live="polite" className="space-y-6">
        {state.error !== undefined && <p role="alert" className="rounded-lg border border-destructive bg-card p-4">{errorText(state.error)}</p>}
        {pair && (
          <>
            <p className="text-xl font-semibold">
              {original === edited
                ? t("দুটো মেসেজ একই। একটা বদল আনুন।", "Both messages are the same. Make a change.")
                : change === 0
                  ? t("স্কোর একই আছে।", "The score did not move.")
                  : change < 0
                    ? t(`স্কোর ${num(-change)} কমেছে।`, `The score fell by ${num(-change)}.`)
                    : t(`স্কোর ${num(change)} বেড়েছে।`, `The score rose by ${num(change)}.`)}
              {pair.before.verdict !== pair.after.verdict && ` ${t("সিদ্ধান্তও বদলেছে।", "The verdict changed too.")}`}
            </p>
            <div className="grid gap-6 md:grid-cols-2">
              {[pair.before, pair.after].map((r, i) => (
                <section key={i} className="space-y-4 rounded-xl border bg-card p-5" aria-label={i ? t("বদলানো মেসেজ", "Edited") : t("আসল মেসেজ", "Original")}>
                  <VerdictTag verdict={r.verdict} className="text-2xl" />
                  <ScoreScale score={r.score} verdict={r.verdict} />
                  <MarkedMessage result={r} />
                </section>
              ))}
            </div>
            {lost.length + gained.length > 0 && (
              <div className="grid gap-6 md:grid-cols-2">
                {[[lost, t("যে লক্ষণ আর ধরা পড়েনি", "Signs no longer caught")], [gained, t("নতুন যে লক্ষণ ধরা পড়েছে", "New signs caught")]].map(([list, title]) =>
                  list.length ? (
                    <div key={title as string}>
                      <h2 className="font-semibold">{title}</h2>
                      <ul className="mt-1 list-disc pl-5">{(list as string[]).map((c) => <li key={c}>{label(REASON, c)}</li>)}</ul>
                    </div>
                  ) : null,
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
