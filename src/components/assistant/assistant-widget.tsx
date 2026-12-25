"use client";

import { useEffect, useState } from "react";
import { Loader2, MessageCircle, Send, X } from "lucide-react";
import { api } from "@/lib/api";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const showNewest = (node: HTMLElement | null) => node?.scrollIntoView({ block: "nearest" });

type Turn = { role: "user" | "assistant"; text: string };

export function AssistantWidget() {
  const { t, lang, errorText } = useLanguage();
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

  if (!available) return null;

  async function send() {
    const text = message.trim();
    if (!text || !consent || !adult || busy) return;
    setBusy(true); setError(undefined); setMessage("");
    try {
      const response = await api.assistantChat({ message: text, language: lang, consent: true, history: turns.slice(-6) });
      setTurns((current) => [...current, { role: "user" as const, text }, { role: "assistant" as const, text: response.reply }].slice(-8));
    } catch (cause) { setError(errorText(cause)); setMessage(text); }
    finally { setBusy(false); }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && <section className="mb-3 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border bg-card p-4 shadow-xl" aria-label={t("সহায়ক", "Assistant")}>
        <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">{t("SentinelAI সহায়ক", "SentinelAI Assistant")}</h2><Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label={t("বন্ধ করুন", "Close")}><X className="size-4" /></Button></div>
        <p className="mb-2 text-xs font-semibold text-muted-foreground">{t("এআই-এর উত্তর, নিরাপত্তা রায় নয়।", "AI answer, not a security verdict.")}</p><p className="mb-3 text-xs text-muted-foreground">{t("এটি সাধারণ তথ্যের জন্য। আপনার প্রশ্ন Google Gemini-তে পাঠানো হবে। ফোন নম্বর, কোড ও ইমেইল ঢেকে দেওয়া হয়, তবু নাম, পাসওয়ার্ড বা অন্য সংবেদনশীল তথ্য লিখবেন না।", "General information only. Your question will be processed by Google Gemini. Phone numbers, codes and emails are masked first, but do not share names, passwords or other sensitive information.")}</p>
        <div className="mb-3 space-y-2 text-xs"><label className="flex gap-2"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />{t("আমি নিশ্চিত করছি যে আমি ১৮ বছর বা তার বেশি বয়সী।", "I confirm that I am 18 years or older.")}</label><label className="flex gap-2"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{t("আমি বুঝেছি যে আমার প্রশ্ন Google Gemini-তে পাঠানো হবে এবং এতে সম্মতি দিচ্ছি।", "I understand that my question will be sent to Google Gemini and I consent to this.")}</label></div>
        <div className="max-h-48 space-y-2 overflow-y-auto text-sm">{turns.map((turn, index) => <p key={index} ref={index === turns.length - 1 ? showNewest : undefined} className={cn("break-words whitespace-pre-wrap", turn.role === "user" && "text-right")}>{turn.text}</p>)}</div>
        {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
        <div className="mt-3 flex gap-2"><Input value={message} maxLength={1000} disabled={!consent || !adult || busy} onChange={(e) => setMessage(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void send(); }} placeholder={t("প্রশ্ন লিখুন", "Ask a question")} /><Button size="icon" disabled={!consent || !adult || busy || !message.trim()} onClick={() => void send()} aria-label={t("পাঠান", "Send")}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}</Button></div>
      </section>}
      <Button onClick={() => setOpen((value) => !value)} className="size-12 rounded-full bg-primary text-primary-foreground shadow-lg" aria-expanded={open} aria-label={t("সহায়ক", "Assistant")}><MessageCircle className="size-5" /></Button>
    </div>
  );
}
