"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";

/**
 * Full-width premium hero with a human-centered local cybersecurity visual.
 */
export function Hero() {
  const { t } = useLanguage();

  return (
    <section className="relative isolate overflow-hidden bg-[linear-gradient(120deg,#F8FAFC_0%,#E6F7F2_52%,#E0F7FA_100%)] text-[#0B192C] dark:bg-[linear-gradient(120deg,#0B192C_0%,#0B2B35_55%,#0B3440_100%)] dark:text-white">
      {/* Unified background keeps the editorial two-column composition connected. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-45 bg-[radial-gradient(circle_at_76%_48%,rgba(15,118,110,0.2),transparent_34%),linear-gradient(90deg,transparent_0%,rgba(15,118,110,0.035)_1px,transparent_1px)] [background-size:auto,42px_42px] dark:opacity-25"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 sm:px-10 lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:px-8 lg:py-24">
        {/* ---------- Left: copy ---------- */}
        <div className="max-w-xl">
          <p
            className="hero-enter text-5xl font-bold tracking-[-0.04em] text-transparent bg-clip-text bg-[linear-gradient(100deg,#0F766E,#06B6D4)] sm:text-6xl"
            style={{ animationDelay: "0.05s" }}
          >
            SentinelAI
          </p>

          <p className="hero-enter mt-5 inline-flex rounded-full border border-[#0891B2]/20 bg-white/55 px-4 py-2 text-sm font-semibold text-[#0F766E] shadow-sm dark:border-[#5EEAD4]/20 dark:bg-white/10 dark:text-[#8BE3C8]" style={{ animationDelay: "0.1s" }}>
            {t("প্রতিদিনের ডিজিটাল নিরাপত্তা", "Everyday digital safety")}
          </p>

          <h1
            className="hero-enter mt-6 max-w-2xl text-4xl font-bold tracking-[-0.04em] leading-[1.08] text-[#0B192C] sm:text-5xl lg:text-6xl dark:text-white"
            style={{ animationDelay: "0.15s" }}
          >
            {t("ক্লিক করার আগে যাচাই করুন।", "Check before you click.")}
          </h1>

          <p
            className="hero-enter mt-6 max-w-lg text-base leading-7 text-[#526987] sm:text-lg sm:leading-8 dark:text-white/75"
            style={{ animationDelay: "0.3s" }}
          >
            {t(
              "সন্দেহজনক মেসেজ বা লিংক পেয়েছেন? SentinelAI দিয়ে যাচাই করুন, সম্ভাব্য ঝুঁকি বুঝুন এবং নিরাপদ সিদ্ধান্ত নিন।",
              "Suspicious message or link? Check it with SentinelAI, understand the risks, and make safer digital decisions.",
            )}
          </p>

          <div className="hero-enter mt-9 flex flex-wrap gap-3" style={{ animationDelay: "0.45s" }}>
            <Button
              asChild
              size="lg"
              className="group h-12 rounded-full bg-[linear-gradient(100deg,#0F766E,#06B6D4)] px-6 text-base font-semibold text-white shadow-[0_12px_28px_-16px_rgba(15,118,110,0.55)] hover:brightness-105"
            >
              <Link href="/analyze">
                {t("স্ক্যাম যাচাই করুন", "Check for Scams")}
                <ArrowRight className="transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              className="h-12 rounded-full border border-[#72BDB5] bg-white/50 px-6 text-base text-[#0B4F52] shadow-none hover:bg-white hover:text-[#0B4F52] dark:border-[#4E9E9A] dark:bg-transparent dark:text-white dark:hover:bg-white/10 dark:hover:text-white"
              variant="outline"
            >
              <Link href="/#how-it-works">{t("কীভাবে কাজ করে", "How It Works")}</Link>
            </Button>
          </div>
        </div>

        {/* ---------- Right: visual ---------- */}
        <div
          className="hero-enter relative mx-auto aspect-square w-full max-w-sm sm:max-w-md lg:max-w-lg"
          style={{ animationDelay: "0.35s" }}
          aria-hidden="true"
        >
          <div className="hero-guardian absolute inset-0 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- supplied local transparent PNG */}
            <img
              src="/images/sentinel-hero.png"
              alt=""
              className="h-auto w-[min(100%,600px)] object-contain"
            />
          </div>

        </div>
      </div>
    </section>
  );
}
