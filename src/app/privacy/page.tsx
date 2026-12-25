"use client";

import { Cookie, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { useAccount } from "@/components/providers/account-provider";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function PrivacyPage() {
  const { t } = useLanguage();
  const { account, loading } = useAccount();
  const router = useRouter();
  useEffect(() => { if (!loading && !account) router.replace("/login"); }, [account, loading, router]);
  if (loading || !account) return null;
  const sections = [
    [EyeOff, ["যাচাই ও তথ্য ঢেকে দেওয়া", "Analysis and masking"], ["লগইন ছাড়াই যাচাই করা যায়। ফোন নম্বর, কোড ও ইমেইলের মতো তথ্য খুঁজে ঢেকে দেওয়া হয়, তবে সব ধরা পড়বে এমন নিশ্চয়তা নেই। আপনার দেওয়া লিংক কখনো খোলা হয় না।", "Guest analysis works without an account. SentinelAI attempts to mask sensitive information, but masking is not guaranteed to catch everything. Submitted URLs are analyzed without opening or fetching them."]],
    [ShieldCheck, ["কতদিন থাকে ও ব্যক্তিগত ইতিহাস", "Retention and private history"], ["যাচাই করা মেসেজ, তথ্য ঢেকে দিয়ে, ৩০ দিন রাখা হয়। ব্যক্তিগত ইতিহাস নিজে থেকে জমে না, আপনি চাইলে তবেই সংরক্ষণ হয়। সংরক্ষিত ফলও ৩০ দিন পর মুছে যায়, আগে চাইলে আপনি নিজেই মুছতে পারেন।", "Anonymous analysis is retained for 30 days. Private history is never automatic: you explicitly choose Save. Saved records expire after 30 days and can be deleted from history."]],
    [LockKeyhole, ["কুকি ও সহায়ক", "Cookies and assistant"], ["লগইনের কুকি ওয়েবপেজের কোনো স্ক্রিপ্ট পড়তে পারে না (HTTP-only)। সহায়ক ব্যবহার করতে আপনার সম্মতি লাগে, কারণ প্রশ্নটি Google Gemini-তে পাঠানো হয়। ফোন নম্বর, কোড ও ইমেইল আগে ঢেকে দেওয়া হয়, তবু পাসওয়ার্ড বা ব্যক্তিগত তথ্য লিখবেন না। সহায়কটি ১৮ বছর বা তার বেশি বয়সীদের জন্য।", "Session cookies are HTTP-only. The optional assistant requires consent for external Gemini processing; phone numbers, codes and emails are masked first when possible, but never submit passwords or private details. The assistant is for adults 18 and over."]],
  ] as const;
  return <div className="mx-auto max-w-5xl space-y-8 py-4 sm:py-8"><header className="rounded-2xl bg-[linear-gradient(120deg,#0B192C,#0F766E)] p-6 text-white sm:p-9"><p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-200">{t("তথ্য ও গোপনীয়তা", "Information and privacy")}</p><h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{t("গোপনীয়তা তথ্য", "Privacy information")}</h1><p className="mt-3 max-w-2xl text-sm leading-7 text-slate-200 sm:text-base">{t("আপনার মেসেজ, কুকি ও সংরক্ষিত ইতিহাস নিয়ে SentinelAI কী করে, তা এখানে লেখা আছে।", "This page explains how SentinelAI handles analysis, masking, cookies and optional history.")}</p></header><div className="grid gap-4 sm:grid-cols-3"><div className="rounded-xl border bg-card p-4"><Cookie className="size-5 text-primary" /><p className="mt-2 text-sm font-semibold">{t("সুরক্ষিত কুকি", "Protected cookies")}</p></div><div className="rounded-xl border bg-card p-4"><EyeOff className="size-5 text-primary" /><p className="mt-2 text-sm font-semibold">{t("তথ্য ঢেকে দেওয়া", "Sensitive data masking")}</p></div><div className="rounded-xl border bg-card p-4"><LockKeyhole className="size-5 text-primary" /><p className="mt-2 text-sm font-semibold">{t("আপনার নিয়ন্ত্রণে ইতিহাস", "History by your choice")}</p></div></div><div className="space-y-4">{sections.map(([Icon, title, body]) => <section key={title[1]} className="rounded-2xl border bg-card p-5 sm:p-6"><div className="flex items-start gap-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" aria-hidden /></span><div><h2 className="text-xl font-bold">{t(title[0], title[1])}</h2><p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">{t(body[0], body[1])}</p></div></div></section>)}</div></div>;
}
