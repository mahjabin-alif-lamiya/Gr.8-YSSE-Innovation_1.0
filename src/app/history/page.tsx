"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock3, FileText, History as HistoryIcon, Link2, MessageSquare, ShieldCheck, Trash2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api } from "@/lib/api";
import { useLanguage } from "@/components/providers/language-provider";
import { useAccount } from "@/components/providers/account-provider";
import { Button } from "@/components/ui/button";
import { VerdictTag } from "@/components/shared/verdict";
import type { HistoryItem } from "@/schemas/api";

const limit = 20;

export default function History() {
  const { t, date, errorText } = useLanguage();
  const { account, loading: session } = useAccount();
  const [items, setItems] = useState<HistoryItem[]>();
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<unknown>();
  const [deleting, setDeleting] = useState<string>();

  useEffect(() => {
    if (!account) return;
    void api.history(limit, offset).then((result) => { setItems(result.items); setTotal(result.total); setError(undefined); }).catch(setError);
  }, [account, offset]);

  const summary = useMemo(() => ({
    total: items?.length ?? 0,
    high: items?.filter((item) => item.verdict === "high_risk").length ?? 0,
    review: items?.filter((item) => item.verdict === "needs_review" || item.verdict === "suspicious").length ?? 0,
  }), [items]);
  const summaryCards: [LucideIcon, string, number][] = [
    [HistoryIcon, t("লোড করা ফল", "Loaded records"), summary.total],
    [ShieldCheck, t("উচ্চ ঝুঁকি", "High risk"), summary.high],
    [Clock3, t("পর্যালোচনা দরকার", "Needs review"), summary.review],
  ];
  const quickActions: [LucideIcon, string, string][] = [
    [MessageSquare, t("মেসেজ চেক", "Message Check"), "/analyze"],
    [Link2, t("লিংক চেক", "URL Check"), "/analyze"],
    [ShieldCheck, t("নিরাপত্তা গাইড", "Safety Guide"), "/safety-guide"],
    [FileText, t("সহায়তা ও সাপোর্ট", "Help & Support"), "/help-support"],
  ];

  async function remove(id: string) {
    if (deleting) return;
    setDeleting(id);
    try { await api.deleteHistory(id); setItems((current) => current?.filter((item) => item.id !== id)); setTotal((current) => Math.max(0, current - 1)); }
    catch (cause) { setError(cause); }
    finally { setDeleting(undefined); }
  }

  if (session) return <p aria-live="polite">{t("লোড হচ্ছে", "Loading your workspace")}</p>;
  if (!account) return <div className="mx-auto max-w-2xl rounded-2xl border border-[#C7E6E0] bg-[#E6F7F2] p-8 text-center dark:border-white/10 dark:bg-[#102633]"><ShieldCheck className="mx-auto size-10 text-primary" aria-hidden /><h1 className="mt-4 text-3xl font-bold">{t("ব্যক্তিগত ইতিহাস", "Private history")}</h1><p className="mt-2 text-muted-foreground">{t("সংরক্ষিত ফল দেখতে সাইন ইন করুন।", "Sign in to view your saved checks.")}</p><Button asChild className="mt-6"><Link href="/login">{t("লগইন করুন", "Sign in")}<ArrowRight /></Link></Button></div>;

  return <div className="mx-auto max-w-6xl space-y-8">
    <section className="rounded-2xl bg-[linear-gradient(120deg,#0B192C,#0F766E)] p-6 text-white sm:p-8"><p className="text-sm font-semibold text-cyan-100">{t("ব্যক্তিগত নিরাপত্তা workspace", "Personal safety workspace")}</p><div className="mt-2 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><h1 className="text-3xl font-bold sm:text-4xl">{t("স্বাগতম", "Welcome back")}</h1><p className="mt-2 text-sm text-slate-200">{account.email}</p></div><Button asChild className="bg-white text-[#0B192C] hover:bg-cyan-50"><Link href="/analyze">{t("স্ক্যাম চেক শুরু করুন", "Start a scam check")}<ArrowRight /></Link></Button></div></section>
    <section className="grid gap-4 sm:grid-cols-3" aria-label={t("ইতিহাসের সারাংশ", "History summary")}>{summaryCards.map(([Icon, label, value]) => <div key={label as string} className="rounded-xl border bg-card p-5"><Icon className="size-5 text-primary" aria-hidden /><p className="mt-3 text-2xl font-bold">{value as number}</p><p className="text-sm text-muted-foreground">{label as string}</p></div>)}</section>
    <p className="-mt-5 text-xs text-muted-foreground">{t("এই সংখ্যা শুধু বর্তমানে লোড করা রেকর্ডের হিসাব।", "Counts are limited to the records currently loaded.")}</p>
    <nav className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label={t("দ্রুত লিংক", "Quick actions")}>{quickActions.map(([Icon, label, href]) => <Link key={`${href}-${label}`} href={href as string} className="flex items-center gap-3 rounded-xl border bg-card p-4 font-semibold transition-colors hover:border-primary hover:bg-accent"><Icon className="size-5 text-primary" aria-hidden />{label as string}<ArrowRight className="ml-auto size-4" aria-hidden /></Link>)}</nav>
    <section><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-2xl font-bold">{t("সাম্প্রতিক সংরক্ষিত চেক", "Recent saved checks")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("শুধু আপনার নিজের সংরক্ষিত ফল এখানে দেখা যায়।", "Only your explicitly saved results appear here.")}</p></div><p className="text-sm text-muted-foreground">{t("৩০ দিন পর ফল মুছে যায়।", "Results expire after 30 days.")}</p></div>
      {error !== undefined && <p role="alert" className="mt-5 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{errorText(error)}</p>}
      {!items && !error && <p aria-live="polite" className="mt-5">{t("লোড হচ্ছে", "Loading saved checks")}</p>}
      {items?.length === 0 && <div className="mt-5 rounded-2xl border border-dashed p-10 text-center"><HistoryIcon className="mx-auto size-10 text-primary" aria-hidden /><h3 className="mt-4 text-xl font-bold">{t("এখনো কোনো ফল সংরক্ষণ করেননি", "No saved checks yet")}</h3><p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{t("বিশ্লেষণের পর Save to History চাপলে ফলটি এখানে দেখা যাবে।", "After an analysis, choose Save to History to keep it here.")}</p><Button asChild className="mt-5"><Link href="/analyze">{t("স্ক্যাম চেক শুরু করুন", "Start a scam check")}<ArrowRight /></Link></Button></div>}
      <div className="mt-5 space-y-3">{items?.map((item) => <div key={item.id} className="flex items-start gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary"><Link href={`/history/${item.id}`} className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-3"><VerdictTag verdict={item.verdict} /><span className="text-sm text-muted-foreground">{date(item.created_at)}</span></div><p className="mt-3 line-clamp-2 text-sm">{item.masked_text}</p><p className="mt-2 text-xs text-muted-foreground">{item.input_type} · {item.scam_type}</p></Link><button type="button" onClick={() => void remove(item.id)} disabled={deleting === item.id} className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label={t("ফল মুছুন", "Delete saved result")}><Trash2 className="size-4" aria-hidden /></button></div>)}</div>
      {total > limit && <div className="mt-6 flex gap-2"><Button variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>{t("আগের ফল", "Previous")}</Button><Button variant="outline" disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}>{t("পরের ফল", "Next")}</Button></div>}
    </section>
  </div>;
}
