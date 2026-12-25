"use client";

import { useEffect, useState } from "react";
import { Bot, Loader2, Send, X } from "lucide-react";
import { api } from "@/lib/api";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { usePathname, useRouter } from "next/navigation";

const showNewest = (node: HTMLElement | null) => node?.scrollIntoView({ block: "nearest" });

type Turn = { role: "user" | "assistant"; text: string };

export function AssistantWidget() {
  const { t, lang, errorText } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [adult, setAdult] = useState(false);
  const [message, setMessage] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void api.assistantStatus().then((status) => { if (active) setAvailable(status.available); }).catch(() => { if (active) setAvailable(false); });
    return () => { active = false; };
  }, []);

  if (pathname === "/assistant" || pathname.startsWith("/admin")) return null;

  const ready = adult && consent;
  const questions = [
    t("ফিশিং কী?", "What is phishing?"),
    t("ওটিপি দিয়ে ফেললে কী করব?", "What should I do if I shared an OTP?"),
    t("সন্দেহজনক মেসেজ চিনব কীভাবে?", "How do I spot a suspicious message?"),
  ];

  async function send(question = message) {
    const text = question.trim();
    if (!text || !ready || busy) return;
    setBusy(true); setError(undefined); setMessage("");
    try {
      const response = await api.assistantChat({ message: text, language: lang, consent: true, history: turns.slice(-6) });
      setTurns((current) => [...current, { role: "user" as const, text }, { role: "assistant" as const, text: response.reply }].slice(-8));
    } catch (cause) { setError(errorText(cause)); setMessage(text); }
    finally { setBusy(false); }
  }

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-5 sm:bottom-5">
      {open && (
        <section
          aria-label={t("সহায়ক", "Assistant")}
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
          className="pointer-events-auto max-h-[calc(100dvh-11rem)] w-[min(23rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border bg-card p-4 shadow-xl"
        >
          <div className="mb-3 flex items-center gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Bot className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{t("SentinelAI সহায়ক", "SentinelAI Assistant")}</h2>
              <p className="text-xs text-muted-foreground">{t("এআই-এর উত্তর, নিরাপত্তা রায় নয়।", "AI answer, not a security verdict.")}</p>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label={t("বন্ধ করুন", "Close")}><X className="size-4" /></Button>
          </div>

          <p className="mb-3 text-xs text-muted-foreground">{t("আপনার প্রশ্ন Google Gemini-তে পাঠানো হবে। ফোন নম্বর, কোড ও ইমেইল ঢেকে দেওয়া হয়, তবু নাম, পাসওয়ার্ড বা অন্য সংবেদনশীল তথ্য লিখবেন না।", "Your question will be processed by Google Gemini. Phone numbers, codes and emails are masked first, but do not share names, passwords or other sensitive information.")}</p>
          <div className="mb-3 space-y-2 text-xs">
            <label className="flex gap-2"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />{t("আমি নিশ্চিত করছি যে আমি ১৮ বছর বা তার বেশি বয়সী।", "I confirm that I am 18 years or older.")}</label>
            <label className="flex gap-2"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{t("আমি বুঝেছি যে আমার প্রশ্ন Google Gemini-তে পাঠানো হবে এবং এতে সম্মতি দিচ্ছি।", "I understand that my question will be sent to Google Gemini and I consent to this.")}</label>
          </div>

          {ready && turns.length === 0 && !busy && (
            <div className="mb-3 flex flex-col items-start gap-2">
              {questions.map((q) => (
                <button key={q} type="button" onClick={() => void send(q)} className="rounded-full border bg-background px-3 py-1.5 text-left text-sm hover:bg-accent">{q}</button>
              ))}
            </div>
          )}
          <div aria-live="polite" className="max-h-64 space-y-2 overflow-y-auto text-sm">
            {turns.map((turn, index) => (
              <p
                key={index}
                ref={index === turns.length - 1 ? showNewest : undefined}
                className={cn("w-fit max-w-[88%] rounded-2xl px-3 py-2 break-words whitespace-pre-wrap", turn.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted")}
              >
                {turn.text}
              </p>
            ))}
            {busy && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden />{t("উত্তর তৈরি হচ্ছে", "Writing an answer")}</p>}
          </div>
          {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
          <div className="mt-3 flex gap-2">
            <Input value={message} maxLength={1000} disabled={!ready || busy} onChange={(e) => setMessage(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) void send(); }} aria-label={t("প্রশ্ন লিখুন", "Ask a question")} placeholder={t("প্রশ্ন লিখুন", "Ask a question")} />
            <Button size="icon" disabled={!ready || busy || !message.trim()} onClick={() => void send()} aria-label={t("পাঠান", "Send")}><Send className="size-4" /></Button>
          </div>
          {turns.length > 0 && <button type="button" disabled={busy} onClick={() => { setTurns([]); setError(undefined); }} className="mt-3 text-xs text-muted-foreground underline underline-offset-4">{t("কথোপকথন মুছুন", "Clear conversation")}</button>}
        </section>
      )}
      <Button onClick={() => router.push("/assistant")} className="group pointer-events-auto size-16 rounded-full border-2 border-cyan-200/80 bg-[#E6F7F2] p-1.5 text-primary shadow-[0_10px_30px_rgba(6,182,212,0.3)] transition-transform duration-200 hover:scale-110 dark:border-cyan-400/40 dark:bg-[#123B43] motion-safe:animate-[assistant-float_4s_ease-in-out_infinite]" aria-label={t("সহায়ক খুলুন", "Open assistant")}><img src="/images/sentinel-robot.svg" alt="" className="size-full transition-transform duration-200 group-hover:scale-105" /></Button>
    </div>
  );
}
