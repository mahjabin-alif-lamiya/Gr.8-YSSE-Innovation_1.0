"use client";

import { Search, ShieldCheck, ListChecks } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { FeatureSection } from "@/components/home/feature-section";
import { Hero } from "@/components/home/hero";
import { QuickCheck } from "@/components/home/quick-check";
import { Reveal } from "@/components/home/reveal";

export default function Home() {
  return <LandingPage />;
}

function LandingPage() {
  const { t } = useLanguage();

  const steps = [
    ["01", t("মেসেজ বা লিংক দিন", "Submit a message or link"), t("সন্দেহজনক SMS, চ্যাট মেসেজ বা URL কপি করে SentinelAI-তে দিন। কোনো লিংক খোলা হয় না।", "Paste a suspicious SMS, chat message or URL into SentinelAI. Submitted links are never opened.")],
    ["02", t("ঝুঁকি বিশ্লেষণ হয়", "Signals are analyzed"), t("ভাষা, লিংক, প্রতারণার লক্ষণ এবং একাধিক নিরাপত্তা সংকেত একসঙ্গে পরীক্ষা করা হয়।", "Language, links, scam indicators and multiple security signals are checked together.")],
    ["03", t("প্রমাণসহ সিদ্ধান্ত নিন", "Decide with evidence"), t("ঝুঁকির মাত্রা, শনাক্ত কারণ এবং নিরাপদ পরবর্তী পদক্ষেপ পরিষ্কারভাবে দেখুন।", "Review the risk level, detected reasons and safer next steps in plain language.")],
  ];

  return (
    <div className="mx-[calc(50%-50vw)] -my-8 sm:-my-12">
      {/* 3. Hero */}
      <Hero />
      <QuickCheck />

      {/* How it works (navbar anchor: /#how-it-works) */}
      <section id="how-it-works" className="border-y border-[#E5ECE9] bg-[#F8FAFC] px-6 py-16 sm:px-10 lg:px-8 lg:py-20 dark:border-white/10 dark:bg-[#0A1B26]">
        <div className="mx-auto max-w-7xl">
          <Reveal className="text-center">
              <h2 className="text-2xl font-bold tracking-[-0.03em] text-[#17231F] sm:text-3xl dark:text-white">
              {t("কীভাবে কাজ করে", "How It Works")}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              {t(
                "একটি সন্দেহজনক মেসেজ বা লিংক থেকে শুরু করে নিরাপদ পরবর্তী পদক্ষেপ পর্যন্ত পুরো প্রক্রিয়াটি সহজভাবে বুঝুন।",
                "Understand the full process from a suspicious message or link to a safer next step.",
              )}
            </p>
          </Reveal>
          <Reveal className="mt-9 grid gap-4 md:grid-cols-3" delay={120}>
            {steps.map(([number, title, description], index) => {
              const Icon = index === 0 ? Search : index === 1 ? ShieldCheck : ListChecks;
              return (
                <div key={number} className="relative rounded-xl border border-[#DCE8E3] bg-white p-5 shadow-[0_12px_30px_-24px_rgba(16,38,58,0.5)] dark:border-white/10 dark:bg-[#102633]">
                  <span className="text-sm font-bold tracking-[0.12em] text-[#5C706F] uppercase dark:text-[#A2BFBE]">{t(`ধাপ ${number}`, `Step ${number}`)}</span>
                  <div className="mt-5 flex size-11 items-center justify-center rounded-xl bg-[#E2F4EE] text-[#0F766E] dark:bg-[#173B43] dark:text-[#65D0C2]"><Icon className="size-5" strokeWidth={1.8} aria-hidden /></div>
                  <h3 className="mt-5 text-lg font-bold text-[#17231F] dark:text-white">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
                </div>
              );
            })}
          </Reveal>
        </div>
      </section>

      {/* 5. Message Check — text left, illustration right */}
      <FeatureSection
        tone="mint"
        eyebrow={t("মেসেজ চেক", "Message Check")}
        heading={t("সন্দেহজনক মেসেজ পেয়েছেন?", "Received a suspicious message?")}
        description={t(
          "বাংলা, বাংলিশ ও ইংরেজি — যে ভাষাতেই মেসেজ আসুক, SentinelAI প্রতারণার লক্ষণগুলো ধরে এবং সহজ ভাষায় বুঝিয়ে দেয়।",
          "Whether it arrives in Bangla, Banglish or English, SentinelAI identifies the potential warning signs of a scam and explains them clearly.",
        )}
        points={[
          t("আপনার সন্দেহজনক মেসেজটি পেস্ট করুন।", "Paste your suspicious message."),
          t("কতটা ঝুঁকি আছে বুঝুন।", "Understand the potential risk."),
          t("এরপর কী করবেন জানুন।", "Know what to do next."),
        ]}
        cta={{ label: t("মেসেজ চেক করুন", "Check Message"), href: "/analyze" }}
        image={{
          src: "/images/scam-check.png",
          alt: t("একজন ব্যক্তি মোবাইলে সন্দেহজনক মেসেজ যাচাই করছেন", "A person reviewing a suspicious message on a phone"),
          className: "saturate-[0.9] hue-rotate-[-55deg]",
        }}
      />

      {/* 6. URL Check — illustration left, text right */}
      <FeatureSection
        reversed
        tone="white"
        eyebrow={t("লিংক চেক", "URL Check")}
        heading={t("ক্লিক করার আগে লিংক যাচাই করুন।", "Check links before clicking.")}
        description={t(
          "সন্দেহজনক লিংকের লেখাটি পড়ে হুমকির ইঙ্গিত দেখানো হয় — লিংকটি কখনো খোলা হয় না।",
          "SentinelAI reads the text of a suspicious link and shows potential warning signs — the link itself is never opened or fetched.",
        )}
        points={[
          t("সন্দেহজনক একটি লিংক পেস্ট করুন।", "Paste a suspicious link."),
          t("সতর্কতার লক্ষণগুলো দেখুন।", "Review potential warning signs."),
          t("জেনেবুঝে সিদ্ধান্ত নিন।", "Make an informed decision."),
        ]}
        cta={{ label: t("লিংক যাচাই করুন", "Check a Link"), href: "/analyze" }}
        image={{
          src: "/images/url-check.png",
          alt: t("একজন ব্যক্তি নিরাপদভাবে সন্দেহজনক লিংক যাচাই করছেন", "A person safely reviewing a suspicious link"),
          className: "contrast-[1.04] saturate-[1.06]",
        }}
      />

      {/* 7. Explainable Risk Analysis — text left, illustration right */}
      <FeatureSection
        tone="mint"
        eyebrow={t("ব্যাখ্যাযোগ্য ঝুঁকি বিশ্লেষণ", "Explainable Risk Analysis")}
        heading={t("ঝুঁকি জানুন, কারণ বুঝুন।", "Know the risk. Understand the reason.")}
        description={t(
          "SentinelAI সন্দেহজনক সংকেত বিশ্লেষণ করে, ঝুঁকির মাত্রা দেখায় এবং নিরাপদ পদক্ষেপের পরামর্শ দেয়।",
          "SentinelAI explains suspicious signals, shows the risk level and recommends safer next steps.",
        )}
        points={[
          t("ঝুঁকির মাত্রা বুঝুন।", "Understand your risk score."),
          t("কেন সতর্ক করা হয়েছে, তা জানুন।", "Discover why content was flagged."),
          t("নিরাপদ পদক্ষেপের নির্দেশনা পান।", "Get actionable safety guidance."),
        ]}
        cta={{ label: t("মডেলের পরীক্ষার ফলাফল দেখুন", "View Model Performance"), href: "/performance" }}
        image={{
          src: "/images/risk-analysis.png",
          alt: t("ঝুঁকির ফল ব্যাখ্যা করা হচ্ছে", "A risk result being explained"),
          className: "contrast-[1.04] saturate-[1.06]",
        }}
      />

      {/* 8. Safety Guide — illustration left, text right */}
      <FeatureSection
        reversed
        tone="white"
        eyebrow={t("নিরাপত্তা গাইড", "Safety Guide")}
        heading={t("প্রতারণা চিনুন। নিরাপদ থাকুন।", "Recognize scams. Stay protected.")}
        description={t(
          "মোবাইল ব্যাংকিং প্রতারণা, ফিশিং, ফেক জব, অনলাইন শপিং প্রতারণা ও ভুয়া পরিচয় — সাধারণ ডিজিটাল হুমকি সম্পর্কে সহজ ভাষায় জানুন।",
          "Learn about common digital threats in plain language — mobile banking fraud, phishing, fake jobs, online shopping fraud and social media impersonation.",
        )}
        points={[
          t("সাধারণ সতর্কতার লক্ষণগুলো শিখুন।", "Learn common warning signs."),
          t("প্রচলিত প্রতারণার ধরনগুলো দেখুন।", "See the common kinds of scam."),
          t("নিরাপদ থাকার নিয়মগুলো বুঝুন।", "Understand how to stay protected."),
        ]}
        cta={{ label: t("নিরাপত্তা গাইড দেখুন", "Explore Safety Guide"), href: "/safety-guide" }}
        image={{
          src: "/images/safety-guide.png",
          alt: t("ডিজিটাল নিরাপত্তার নির্দেশনা", "Digital safety guidance"),
          className: "saturate-[0.9] hue-rotate-[-55deg]",
        }}
      />

      {/* 9. Help & Support — text left, illustration right */}
      <FeatureSection
        tone="mint"
        eyebrow={t("সাহায্য ও সাপোর্ট", "Help & Support")}
        heading={t("অনলাইনে নিরাপদ থাকতে সাহায্য দরকার?", "Need help staying safe online?")}
        description={t(
          "প্রতারণার শিকার হলে কী করবেন, কীভাবে সন্দেহজনক কার্যকলাপ জানাবেন এবং কোথায় সাহায্য পাবেন, সহজ ভাষায় জানুন।",
          "Learn what to do after encountering fraud, how to report suspicious activity and where to find clear cybersecurity guidance.",
        )}
        points={[
          t("প্রতারণার শিকার হলে কী করবেন জানুন।", "Learn what to do after encountering fraud."),
          t("সন্দেহজনক কার্যকলাপ জানান।", "Report suspicious activity."),
          t("কোথায় যোগাযোগ করবেন জানুন।", "Find clear cybersecurity guidance."),
        ]}
        cta={{ label: t("সাহায্য নিন", "Get Support"), href: "/help-support" }}
        image={{
          src: "/images/help-support.png",
          alt: t("অনলাইন নিরাপত্তায় সাহায্য ও সমর্থন", "Help and support staying safe online"),
        }}
      />

    </div>
  );
}
