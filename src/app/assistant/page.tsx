"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Loader2, Mic, Plus, Send, ShieldCheck, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Turn = { role: "user" | "assistant"; text: string };

export default function AssistantPage() {
  const { t, lang, errorText } = useLanguage();
  const [available, setAvailable] = useState(false);
  const [adult, setAdult] = useState(false);
  const [consent, setConsent] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [listening, setListening] = useState(false);
  const ready = false;

  useEffect(() => { void api.assistantStatus().then((result) => setAvailable(result.available)).catch(() => setAvailable(false)); }, []);

  const questions = [
    t("ফিশিং কী?", "What is phishing?"),
    t("সন্দেহজনক মেসেজ পেলে কী করব?", "I received a suspicious message. What should I do?"),
    t("মোবাইল ব্যাংকিং অ্যাকাউন্ট কীভাবে সুরক্ষিত রাখব?", "How can I protect my mobile banking account?"),
    t("অনলাইন প্রতারণা কীভাবে রিপোর্ট করব?", "How can I report online fraud?"),
  ];

  async function send(value = message) {
    const text = value.trim();
    if (!text || !ready || !available || busy) return;
    setBusy(true); setError(undefined); setMessage("");
    try {
      const result = await api.assistantChat({ message: text, language: lang, consent: true, history: turns.slice(-6) });
      setTurns((current) => [...current, { role: "user" as const, text }, { role: "assistant" as const, text: result.reply }].slice(-8));
    } catch (cause) { setError(errorText(cause)); setMessage(text); }
    finally { setBusy(false); }
  }

  function startVoiceInput() {
    const Recognition = (window as Window & { SpeechRecognition?: new () => { lang: string; start: () => void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null } }).SpeechRecognition;
    if (!Recognition) { setError(t("এই ব্রাউজারে voice input নেই।", "Voice input is not available in this browser.")); return; }
    const recognition = new Recognition(); recognition.lang = lang === "bn" ? "bn-BD" : "en-US"; setListening(true);
    recognition.onresult = (event) => { setMessage(Array.from(event.results).map((result) => result[0].transcript).join(" ")); };
    recognition.onend = () => setListening(false); recognition.onerror = () => { setListening(false); setError(t("ভয়েস ইনপুট নেওয়া যায়নি।", "Voice input could not be captured.")); }; recognition.start();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="rounded-2xl bg-[linear-gradient(120deg,#0B192C,#0F766E)] p-6 text-white sm:p-8">
        <div className="flex items-center gap-4"><img src="/images/sentinel-robot.svg" alt="" className="size-16" /><div><p className="text-sm font-semibold text-cyan-100">{t("নিরাপদ সিদ্ধান্তের সহায়ক", "Your safety companion")}</p><h1 className="mt-1 text-3xl font-bold">{t("SentinelAI সহায়ক", "SentinelAI Assistant")}</h1></div></div>
        <p className="mt-4 max-w-2xl text-sm text-slate-200">{t("নিরাপত্তা সম্পর্কে সাধারণ নির্দেশনা পান।", "Get clear, practical safety guidance.")}</p>
      </section>

      {false && <section className="rounded-xl border bg-card p-4"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" /><div><p className="text-sm font-semibold">{t("সাধারণ নিরাপত্তা নির্দেশনা সবার জন্য উন্মুক্ত", "General safety guidance is available to everyone")}</p><p className="mt-1 text-xs text-muted-foreground">{t("এআই চ্যাট চালু করতে নিচের বয়স ও সম্মতি নিশ্চিত করুন। Google Gemini-তে প্রশ্ন পাঠানো হবে।", "Confirm your age and consent below to enable AI chat. Questions are processed by Google Gemini.")}</p><div className="mt-3 grid gap-2 text-xs"><label className="flex gap-2"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />{t("আমি ১৮ বছর বা তার বেশি বয়সী।", "I am 18 years or older.")}</label><label className="flex gap-2"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{t("আমি Google Gemini processing-এ সম্মতি দিচ্ছি।", "I consent to Google Gemini processing.")}</label></div></div></div></section>}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <section className="rounded-2xl border bg-card p-5"><div className="flex items-center justify-between"><h2 className="text-lg font-bold">{t("নিরাপত্তা প্রশ্ন", "Safety questions")}</h2><Button variant="ghost" size="sm" onClick={() => { setTurns([]); setError(undefined); }}><Plus className="size-4" />{t("নতুন চ্যাট", "New chat")}</Button></div><div className="mt-4 space-y-2">{questions.map((question) => <button key={question} type="button" onClick={() => setTurns((current) => [...current, { role: "user" as const, text: question }, { role: "assistant" as const, text: t("নিরাপদ থাকতে লিংকে ক্লিক করবেন না, OTP/PIN শেয়ার করবেন না এবং প্রতিষ্ঠানের অফিসিয়াল নম্বরে যোগাযোগ করুন। বিস্তারিত নির্দেশনার জন্য Safety Guide দেখুন।", "Do not click the link, share OTPs or PINs, and contact the organization through its official channel. See the Safety Guide for detailed steps.") }].slice(-8))} className="w-full rounded-xl border p-3 text-left text-sm hover:bg-accent disabled:opacity-50">{question}</button>)}</div><div className="mt-6 grid gap-2 text-sm"><Link href="/analyze" className="text-primary hover:underline">{t("মেসেজ বা লিংক চেক করুন", "Check a message or link")} →</Link><Link href="/safety-guide" className="text-primary hover:underline">{t("নিরাপত্তা গাইড দেখুন", "Read the Safety Guide")} →</Link><Link href="/help-support" className="text-primary hover:underline">{t("রিপোর্টিং নির্দেশনা", "Reporting guidance")} →</Link></div></section>
        <section className="flex min-h-[26rem] flex-col rounded-2xl border bg-card p-5"><div className="flex items-center gap-2 border-b pb-4"><Bot className="size-5 text-primary" /><h2 className="font-bold">{t("কথোপকথন", "Conversation")}</h2></div><div className="flex-1 space-y-3 overflow-y-auto py-4" aria-live="polite">{turns.map((turn, index) => <p key={index} className={cn("max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap", turn.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted")}>{turn.text}</p>)}{busy && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />{t("উত্তর তৈরি হচ্ছে", "Writing an answer")}</p>}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}</div><div className="flex gap-2"><Button type="button" variant="outline" size="icon" disabled={!ready || !available || busy} onClick={startVoiceInput} aria-label={t("ভয়েস ইনপুট", "Voice input")}><Mic className={cn("size-4", listening && "text-primary animate-pulse")} /></Button><Input value={message} maxLength={1000} disabled={!ready || !available || busy} onChange={(e) => setMessage(e.target.value)} placeholder={t("প্রশ্ন লিখুন", "Ask a safety question")} aria-label={t("প্রশ্ন লিখুন", "Ask a safety question")} /><Button size="icon" disabled={!ready || !available || busy || !message.trim()} onClick={() => void send()} aria-label={t("পাঠান", "Send")}><Send className="size-4" /></Button></div>{turns.length > 0 && <button type="button" className="mt-2 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => setTurns([])}><Trash2 className="size-3" />{t("চ্যাট মুছুন", "Clear chat")}</button>}</section>
      </div>

    </div>
  );
}
