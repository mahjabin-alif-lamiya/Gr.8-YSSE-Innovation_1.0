"use client";

import { Search, ShieldCheck, ListChecks } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { FeatureSection } from "@/components/home/feature-section";
import { Hero } from "@/components/home/hero";
import { Reveal } from "@/components/home/reveal";
import { SiteFooter } from "@/components/home/site-footer";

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
    <div className="-mx-4 -mt-8 overflow-hidden sm:-mx-6 sm:-mt-12 lg:-mx-8">
      {/* 3. Hero */}
      <Hero />

      {/* How it works (navbar anchor: /#how-it-works) */}
      <section id="how-it-works" className="border-y border-[#E5ECE9] bg-[#F8FAFC] px-6 py-16 sm:px-10 lg:px-8 lg:py-20 dark:border-white/10 dark:bg-[#0A1B26]">
        <div className="mx-auto max-w-7xl">
          <Reveal className="text-center">
            <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#17231F] sm:text-4xl dark:text-white">
              {t("নিরাপদ থাকার সহজ উপায়", "A simpler way to stay safe")}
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

      <section className="bg-white px-6 pt-16 pb-4 sm:px-10 lg:px-8 lg:pt-20 dark:bg-[#0A1B26]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-bold tracking-[0.16em] text-[#0F766E] uppercase dark:text-[#5EEAD4]">
            {t("কীভাবে কাজ করে", "How It Works")}
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B192C] sm:text-4xl dark:text-white">
            {t("প্রতিটি ধাপে নিরাপদ সিদ্ধান্ত নিন", "Make safer decisions at every step")}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            {t(
              "নিচের ছবিগুলোতে দেখুন কীভাবে SentinelAI মেসেজ, লিংক এবং ঝুঁকির কারণগুলো সহজভাবে বুঝতে সাহায্য করে।",
              "See how SentinelAI helps you understand messages, links and risk signals through the sections below.",
            )}
          </p>
        </Reveal>
      </section>

      {/* 5. Message Check — text left, illustration right */}
      <FeatureSection
        tone="mint"
        eyebrow={t("প্রতারণা যাচাই", "Scam Check")}
        heading={t("সন্দেহজনক মেসেজ পেয়েছেন?", "Received a suspicious message?")}
        description={t(
          "বাংলা, বাংলিশ ও ইংরেজি — যে ভাষাতেই মেসেজ আসুক, SentinelAI প্রতারণার সম্ভাবনামূলক সতর্কতার লক্ষণ চেনায় ও পরিষ্কারভাবে ব্যাখ্যা করে।",
          "Whether it arrives in Bangla, Banglish or English, SentinelAI identifies the potential warning signs of a scam and explains them clearly.",
        )}
        points={[
          t("আপনার সন্দেহজনক মেসেজটি পেস্ট করুন।", "Paste your suspicious message."),
          t("সম্ভাবনামূলক ঝুঁকিটি বুঝুন।", "Understand the potential risk."),
          t("পরবর্তী কী করবেন জানুন।", "Know what to do next."),
        ]}
        cta={{ label: t("মেসেজ চেক করুন", "Check Message"), href: "/analyze" }}
        image={{
          src: "/images/scam-check.png",
          alt: t("একজন ব্যক্তি মোবাইলে সন্দেহজনক মেসেজ যাচাই করছেন", "A person reviewing a suspicious message on a phone"),
        }}
      />

      {/* 6. URL Check — illustration left, text right */}
      <FeatureSection
        reversed
        tone="white"
        eyebrow={t("লিংক চেক", "URL Check")}
        heading={t("ক্লিক করার আগে লিংক যাচাই করুন।", "Check links before clicking.")}
        description={t(
          "সন্দেহজনক লিংকের লেখাটি পড়ে হুমকির ইঙ্গিত দেখানো হয় — লিংকটি কখনো খোলা বা খোঁজা হয় না।",
          "SentinelAI reads the text of a suspicious link and shows potential warning signs — the link itself is never opened or fetched.",
        )}
        points={[
          t("সন্দেহজনক একটি লিংক পেস্ট করুন।", "Paste a suspicious link."),
          t("সম্ভাবনামূলক সতর্কতার লক্ষণ দেখুন।", "Review potential warning signs."),
          t("ভালোভাবে সিদ্ধান্ত নিন।", "Make an informed decision."),
        ]}
        cta={{ label: t("লিংক যাচাই করুন", "Check a Link"), href: "/analyze" }}
        image={{
          src: "/images/url-check.svg",
          alt: t("একটি সন্দেহজনক লিংক যাচাই করা হচ্ছে", "A suspicious link being checked"),
        }}
      />

      {/* 7. Explainable Risk Analysis — text left, illustration right */}
      <FeatureSection
        tone="mint"
        eyebrow={t("ব্যাখ্যাযোগ্য ঝুঁকি বিশ্লেষণ", "Explainable Risk Analysis")}
        heading={t("কেন ঝুঁকিমূলক বুঝুন।", "Understand why it's risky.")}
        description={t(
          "প্রতিটি ফলের সঙ্গে ঝুঁকির মাত্রা, শনাক্তকরণের কারণ ও প্রস্তাবিত নিরাপত্তা পদক্ষেপ দেওয়া হয় — এগুলো ব্যাখ্যাযোগ্য ইঙ্গিত, প্রতারণার নিশ্চিত সম্ভাবনা নয়।",
          "Every result comes with a risk level, detection reasons and recommended safety actions — explainable signals, not a guaranteed probability of fraud.",
        )}
        points={[
          t("ঝুঁকির মাত্রাটি দেখুন।", "Review the risk level."),
          t("শনাক্তকরণের কারণগুলো বুঝুন।", "Understand the detection reasons."),
          t("প্রস্তাবিত নিরাপত্তা পদক্ষেপ অনুসরণ করুন।", "Follow recommended safety actions."),
        ]}
        cta={{ label: t("কীভাবে কাজ করে", "How It Works"), href: "/#how-it-works" }}
        image={{
          src: "/images/risk-analysis.svg",
          alt: t("ঝুঁকির ফল ব্যাখ্যা করা হচ্ছে", "A risk result being explained"),
        }}
      />

      {/* 8. Safety Guide — illustration left, text right */}
      <FeatureSection
        reversed
        tone="white"
        eyebrow={t("নিরাপত্তা গাইড", "Safety Guide")}
        heading={t("প্রতারণা চিনুন। নিরাপদ থাকুন।", "Recognize scams. Stay protected.")}
        description={t(
          "মোবাইল ব্যাংকিং প্রতারণা, ফিশিং, ফেক জব, অনলাইন শপিং প্রতারণা ও সোশ্যাল মিডিয়া ইমপার্সোনেশন — সাধারণ ডিজিটাল হুমকি সম্পর্কে সহজ ভাষায় জানুন।",
          "Learn about common digital threats in plain language — mobile banking fraud, phishing, fake jobs, online shopping fraud and social media impersonation.",
        )}
        points={[
          t("সাধারণ সতর্কতার লক্ষণগুলো শিখুন।", "Learn common warning signs."),
          t("নিরাপদ, পূর্বনির্ধারিত উদাহরণগুলো দেখুন।", "Explore safe, predefined examples."),
          t("নিরাপদ থাকার নিয়মগুলো বুঝুন।", "Understand how to stay protected."),
        ]}
        cta={{ label: t("নিরাপত্তা গাইড দেখুন", "Explore Safety Guide"), soon: true }}
        image={{
          src: "/images/safety-guide.svg",
          alt: t("ডিজিটাল নিরাপত্তার নির্দেশনা", "Digital safety guidance"),
        }}
      />

      {/* 9. Help & Support — text left, illustration right */}
      <FeatureSection
        tone="mint"
        eyebrow={t("সাহায্য ও সাপোর্ট", "Help & Support")}
        heading={t("অনলাইনে নিরাপদ থাকতে সাহায্য দরকার?", "Need help staying safe online?")}
        description={t(
          "প্রতারণার সম্মুখীন হওয়ার পর কী করবেন, কীভাবে সন্দেহজনক কার্যকলাপ জানাবেন এবং পরিষ্কার সাইবার নিরাপত্তা নির্দেশনা কোথায় পাবেন — সহজ ভাষায় জানুন।",
          "Learn what to do after encountering fraud, how to report suspicious activity and where to find clear cybersecurity guidance.",
        )}
        points={[
          t("প্রতারণার সম্মুখীন হওয়ার পর কী করবেন জানুন।", "Learn what to do after encountering fraud."),
          t("সন্দেহজনক কার্যকলাপ জানান।", "Report suspicious activity."),
          t("পরিষ্কার সাইবার নিরাপত্তা নির্দেশনা খুঁজুন।", "Find clear cybersecurity guidance."),
        ]}
        note={t(
          "SentinelAI কোনো সরকারি পুলিশ মামলা দায়ের করে না — কেবল নির্দেশনা ও প্রস্তুতি দেয়।",
          "SentinelAI does not file official police complaints — it only provides guidance and preparation.",
        )}
        cta={{ label: t("সাহায্য নিন", "Get Support"), soon: true }}
        image={{
          src: "/images/help-support.svg",
          alt: t("অনলাইন নিরাপত্তায় সাহায্য ও সমর্থন", "Help and support staying safe online"),
        }}
      />

      {/* 11. Footer */}
      <SiteFooter />
    </div>
  );
}
