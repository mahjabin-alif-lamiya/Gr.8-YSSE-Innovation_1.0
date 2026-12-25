"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/providers/language-provider";

type FooterLink = { label: string; href: string } | { label: string; soon: true };
type Translate = (bn: string, en: string) => string;

function renderFooterLink(item: FooterLink, t: Translate, comingSoon: string) {
  if ("soon" in item) {
    return (
      <span
        aria-disabled="true"
        title={comingSoon}
        className="inline-flex cursor-not-allowed items-center gap-1.5 text-white/45"
      >
        {item.label}
        <span className="text-[10px] font-bold tracking-wide text-white/30 uppercase">
          {t("শীঘ্রই", "Soon")}
        </span>
      </span>
    );
  }
  return (
    <Link href={item.href} className="text-white/70 transition-colors duration-200 hover:text-[#5EEAD4]">
      {item.label}
    </Link>
  );
}

function LinkColumn({
  heading,
  items,
  t,
  comingSoon,
}: {
  heading: string;
  items: FooterLink[];
  t: Translate;
  comingSoon: string;
}) {
  return (
    <div>
      <h3 className="text-sm font-bold tracking-[0.14em] text-[#5EEAD4] uppercase">{heading}</h3>
      <ul className="mt-4 space-y-3 text-[15px]">
        {items.map((item) => (
          <li key={item.label}>{renderFooterLink(item, t, comingSoon)}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Footer of every page.
 * Only existing, functional destinations are linked; missing routes render as
 * disabled "Soon" items. No invented contact or legal information.
 */
export function SiteFooter() {
  const { t } = useLanguage();
  const comingSoon = t("শীঘ্রই আসছে", "Coming soon");

  const quickLinks: FooterLink[] = [
    { label: t("হোম", "Home"), href: "/" },
    { label: t("কীভাবে কাজ করে", "How It Works"), href: "/#how-it-works" },
    { label: t("স্ক্যাম চেক", "Scam Check"), href: "/analyze" },
    { label: t("নিরাপত্তা গাইড", "Safety Guide"), href: "/safety-guide" },
    { label: t("সাহায্য ও সাপোর্ট", "Help & Support"), href: "/help-support" },
  ];

  const support: FooterLink[] = [
    { label: t("রিপোর্ট করার নিয়ম", "Reporting guidance"), href: "/help-support" },
    { label: t("গোপনীয়তা তথ্য", "Privacy information"), href: "/privacy" },
    { label: t("পরীক্ষার ফল", "Test results"), href: "/performance" },
    { label: t("অ্যাটাক ল্যাব", "Attack Lab"), href: "/attack-lab" },
    { label: t("অ্যাডমিন পোর্টাল", "Admin Portal"), href: "/admin" },
  ];

  return (
    <footer className="bg-[#0C1B2A] px-6 pt-14 pb-8 text-white sm:px-10 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr] lg:gap-14">
          {/* Brand */}
          <div className="max-w-md">
            <Link href="/" aria-label={t("SentinelAI হোম", "SentinelAI home")} className="inline-flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(145deg,#0b3c43,#0F766E_55%,#16a3a2)] text-white shadow-[0_8px_20px_-8px_rgba(15,118,110,0.8)] ring-1 ring-inset ring-white/20">
                <ShieldCheck className="size-5" strokeWidth={2.1} aria-hidden />
              </span>
              <span className="text-lg font-bold tracking-[-0.02em] text-white">
                Sentinel<span className="text-[#5EEAD4]">AI</span>
              </span>
            </Link>
            <p className="mt-4 text-[15px] leading-7 text-white/65">
              {t(
                "বাংলা, বাংলিশ ও ইংরেজি মেসেজ ও লিংকের ঝুঁকি যাচাই ও ব্যাখ্যা করার জন্য তৈরি একটি সাইবার নিরাপত্তা সেবা।",
                "A cybersecurity platform for checking and explaining the risk of Bangla, Banglish and English messages and links.",
              )}
            </p>
          </div>

          <LinkColumn heading={t("দ্রুত লিংক", "Quick Links")} items={quickLinks} t={t} comingSoon={comingSoon} />
          <LinkColumn heading={t("সহায়তা", "Support")} items={support} t={t} comingSoon={comingSoon} />
        </div>

        <div className="mt-12 border-t border-white/10 pt-6">
          <p className="text-center text-sm text-white/50">
            © {new Date().getFullYear()} SentinelAI. {t("সর্বস্বত্ব সংরক্ষিত।", "All rights reserved.")}
          </p>
        </div>
      </div>
    </footer>
  );
}
