"use client";

import { ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/providers/language-provider";

export function AuthLayout({ children, mode }: { children: React.ReactNode; mode: "login" | "register" }) {
  const { t } = useLanguage();
  return <div className="mx-auto grid min-h-[calc(100vh-180px)] max-w-5xl overflow-hidden rounded-3xl border border-border bg-card shadow-[0_24px_80px_rgba(11,25,44,0.12)] lg:grid-cols-[0.9fr_1.1fr]">
    <aside className="relative overflow-hidden bg-[linear-gradient(145deg,#0B192C_0%,#123a4c_55%,#0F766E_100%)] p-8 text-white sm:p-12">
      <div className="absolute -right-16 -top-16 size-48 rounded-full border border-cyan-200/15" /><div className="absolute -bottom-20 -left-16 size-56 rounded-full border border-teal-200/15" />
      <Link href="/" className="relative inline-flex items-center gap-3"><div className="grid size-11 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/20"><ShieldCheck className="size-6 text-cyan-200" /></div><span className="text-xl font-bold tracking-tight">Sentinel<span className="text-cyan-300">AI</span></span></Link>
      <div className="relative mt-16 max-w-sm"><p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-emerald-100 ring-1 ring-white/15"><Sparkles className="size-3.5" />{t("ডিজিটাল নিরাপত্তায় আপনার সঙ্গী", "Your digital safety companion")}</p><h2 className="text-3xl font-bold leading-tight sm:text-4xl">{mode === "login" ? t("নিরাপদ সিদ্ধান্তে ফিরে আসুন।", "Stay one step ahead of scams.") : t("আপনার নিরাপত্তার ইতিহাস নিজের কাছে রাখুন।", "Keep your safety history private.")}</h2><p className="mt-5 text-sm leading-7 text-slate-200">{t("সন্দেহজনক মেসেজ বুঝুন, ঝুঁকি দেখুন এবং আরও আত্মবিশ্বাসের সঙ্গে সিদ্ধান্ত নিন।", "Understand suspicious messages, review the risk, and make safer decisions with confidence.")}</p><ul className="mt-8 space-y-3 text-sm text-slate-100"><li>✓ {t("মাস্ক করা ব্যক্তিগত ইতিহাস", "Masked private history")}</li><li>✓ {t("একই SentinelAI নিরাপত্তা বিশ্লেষণ", "The same SentinelAI risk analysis")}</li><li>✓ {t("আপনার নিয়ন্ত্রণে সংরক্ষণ ও মুছে ফেলা", "Save and delete when you choose")}</li></ul></div>
    </aside><section className="flex items-center bg-background p-6 sm:p-10 lg:p-14"><div className="mx-auto w-full max-w-md">{children}</div></section>
  </div>;
}
