"use client";

import { Loader2, RotateCcw, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/components/providers/language-provider";
import { Detectors, MarkedMessage, Reasons } from "@/components/shared/result-details";
import { ScoreScale, VERDICT_STYLE, VerdictTag } from "@/components/shared/verdict";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ADVICE, VERDICT } from "@/constants/labels";
import { EXAMPLES } from "@/constants/examples";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { MAX_CHARS, type Analysis } from "@/schemas/api";
import { takeShared } from "@/lib/shared";
import { InstallButton } from "./install-button";
import { ReportForm } from "./report-form";
import { useAccount } from "@/components/providers/account-provider";

export function AnalyzeView() {
  const { t, num, label, errorText } = useLanguage();
  const { account } = useAccount();
  const [text, setText] = useState("");
  const [state, setState] = useState<{ loading: boolean; error?: unknown; result?: Analysis }>({ loading: false });
  const resultRef = useRef<HTMLElement>(null);
  const [saveState, setSaveState] = useState<"idle"|"saving"|"saved">("idle");

  async function check(message: string) {
    setState({ loading: true });
    setSaveState("idle");
    try {
      setState({ loading: false, result: await api.analyze(message) });
      requestAnimationFrame(() => resultRef.current?.focus());
    } catch (error) {
      setState({ loading: false, error });
    }
  }

  useEffect(() => {
    // Sharing a message is already the request to check it, so no second tap is needed.
    const timer = setTimeout(() => {
      const shared = takeShared();
      if (!shared.trim()) return;
      setText(shared);
      void check(shared);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const { result } = state;
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim() && !state.loading) void check(text);
        }}
      >
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-primary">{t("প্রতারণা যাচাই", "Scam Check")}</p>
        <h1 className="text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
          {t("বিশ্বাস করার আগে যাচাই করুন।", "Check Before You Trust.")}
        </h1>
        <Label htmlFor="message" className="text-base font-normal text-muted-foreground">
          {t(
            "হেল্পডেস্কে কেউ সন্দেহজনক এসএমএস বা লিংক নিয়ে এলে এখানে পেস্ট করুন। নিজের পাওয়া মেসেজও যাচাই করা যায়। লিংকটি আমরা কখনো খুলি না।",
            "When someone brings a suspicious SMS or link to your helpdesk, paste it here. You can also check one you received yourself. We never open the link.",
          )}
        </Label>
        <div className="rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
        <Textarea
          id="message"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_CHARS}
          rows={5}
          className="min-h-32 bg-card text-lg md:text-lg"
          aria-describedby="message-help"
          placeholder={t("সন্দেহজনক মেসেজ বা লিংক এখানে পেস্ট করুন...", "Paste a suspicious message or URL here...")}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" className="text-base" disabled={!text.trim() || state.loading}>
            {state.loading && <Loader2 className="animate-spin" aria-hidden />}
            {state.loading ? t("যাচাই হচ্ছে", "Checking") : t("যাচাই করুন", "Check message")}
          </Button>
          <Button type="button" variant="ghost" size="lg" disabled={!text || state.loading} onClick={() => { setText(""); setState({ loading: false }); }}><RotateCcw className="size-4" />{t("মুছে দিন", "Clear")}</Button>
          <span id="message-help" className="text-sm text-muted-foreground tabular-nums">
            {num(Array.from(text).length)} / {num(MAX_CHARS)}
          </span>
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-primary" />{t("আপনার লিংক কখনো খোলা বা ফেচ করা হয় না—শুধু লেখা হিসেবে বিশ্লেষণ করা হয়।", "Submitted links are never opened or fetched—they are analyzed as text only.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">{t("উদাহরণ দিয়ে দেখুন:", "Try an example:")}</span>
          {EXAMPLES.map((e) => (
            <Button key={e.text} type="button" variant="outline" size="sm" onClick={() => setText(e.text)}>
              {t(...e.name)}
            </Button>
          ))}
        </div>
      </form>
      <InstallButton />

      <div aria-live="polite">
        {state.error !== undefined && (
          <p role="alert" className="rounded-lg border border-destructive bg-card p-4">{errorText(state.error)}</p>
        )}
      </div>

      {result && (
        <section
          ref={resultRef}
          tabIndex={-1}
          aria-labelledby="verdict"
          className={cn("rounded-2xl border-t-4 bg-card p-5 shadow-lg outline-none sm:p-8", VERDICT_STYLE[result.verdict].border)}
        >
          <h2 id="verdict"><VerdictTag verdict={result.verdict} className="text-3xl font-bold whitespace-normal" /></h2>
          <p className="mt-1 text-lg">{t(...VERDICT[result.verdict].meaning)}</p>
          <h3 className="mt-4 font-semibold">{t("গ্রাহককে যা বলবেন", "What to tell the customer")}</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-lg font-semibold">
            {result.advice_codes.map((code) => <li key={code}>{label(ADVICE, code)}</li>)}
          </ul>
          <div className="mt-6 max-w-md"><ScoreScale score={result.score} verdict={result.verdict} /></div>
          <p className="mt-2 text-xs text-muted-foreground">{t("এই স্কোরটি ঝুঁকির ক্রম, প্রতারণার সম্ভাবনা নয়।", "This score ranks risk; it is not the probability of a scam.")}</p>
          {result.id && result.saved && account && <Button className="mt-5" variant="outline" disabled={saveState === "saving" || saveState === "saved"} onClick={async()=>{setSaveState("saving");try{await api.saveHistory(result.id!);setSaveState("saved")}catch(error){toast.error(errorText(error));setSaveState("idle")}}}>{saveState === "saved" ? t("সংরক্ষিত হয়েছে","Saved") : t("ইতিহাসে সংরক্ষণ করুন","Save to history")}</Button>}

          <div className="mt-6 space-y-7">
            <div>
              <h3 className="mb-2 font-semibold">{t("যে শব্দগুলো চোখে পড়েছে", "Words that stood out")}</h3>
              <MarkedMessage result={result} />
              <p className="mt-2 text-sm text-muted-foreground">
                {t("ফোন নম্বর, কোড ও ইমেইল ঢেকে দেওয়া হয়েছে।", "Phone numbers, codes and emails are masked.")}
              </p>
            </div>
            <div>
              <h2 className="mb-3 text-xl font-bold">{t("কেন এই ফল", "Why this result")}</h2>
              <Reasons reasons={result.reasons} />
            </div>
            <details>
              <summary className="cursor-pointer font-semibold">{t("কোন পরীক্ষা কী বলেছে", "What each check said")}</summary>
              <div className="mt-3"><Detectors detectors={result.detectors} /></div>
              <p className="mt-3 text-sm text-muted-foreground">
                {t("মডেলের সংস্করণ", "Model version")} {result.model_version}
              </p>
            </details>
            {result.id ? (
              <ReportForm key={result.id} analysisId={result.id} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("ফলটি সংরক্ষণ করা যায়নি, তাই এটি নিয়ে রিপোর্ট করা যাবে না।", "This result was not saved, so it cannot be reported.")}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
