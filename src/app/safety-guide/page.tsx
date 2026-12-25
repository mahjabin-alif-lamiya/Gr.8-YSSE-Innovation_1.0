"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ContentPage, ContentSection } from "@/components/shared/content-page";

export default function SafetyGuidePage() {
  return <ContentPage eyebrow={["ডিজিটাল নিরাপত্তা", "Digital safety"]} title={["নিরাপত্তা নির্দেশিকা", "Safety Guide"]} intro={["সাধারণ প্রতারণার লক্ষণ চিনুন এবং সন্দেহজনক কনটেন্ট পেলে কী করবেন তা জানুন।", "Recognize common scam patterns and learn what to do when something feels suspicious."]}>
    <ContentSection title={["যে ধরনের প্রতারণা চিনবেন", "Threats to recognize"]} items={[["ফিশিং ও সন্দেহজনক লিংক", "Phishing and suspicious links"], ["মোবাইল আর্থিক সেবা প্রতারণা", "Mobile financial service scams"], ["অ্যাকাউন্টের পরিচয় নকল", "Account impersonation"], ["ভুয়া shopping offer", "Fake shopping offers"], ["চাকরি ও scholarship scam", "Job and scholarship scams"], ["ভুয়া delivery notification", "Fake delivery notifications"], ["সরকারি পরিচয় নকল", "Government impersonation"], ["OTP ও password নিরাপত্তা", "OTP and password safety"]]} />
    <ContentSection title={["সন্দেহজনক কনটেন্ট পেলে", "When content looks suspicious"]} body={["লিংকে ক্লিক করবেন না, OTP বা password দেবেন না, এবং প্রয়োজনে মেসেজটি প্রতারণা যাচাই পাতায় পরীক্ষা করুন।", "Do not click the link or share an OTP or password. Use Scam Check when you need help assessing the message."]} />
    <ContentSection title={["অ্যাকাউন্ট compromise সন্দেহ হলে", "If your account may be compromised"]} body={["নিজের পরিষেবা প্রদানকারীর official channel-এ যোগাযোগ করুন, password বদলান, active sessions পরীক্ষা করুন এবং প্রাসঙ্গিক transaction দ্রুত report করুন।", "Contact the provider through its official channel, change your password, review active sessions and report relevant transactions quickly."]} />
    <Link href="/analyze" className="inline-flex items-center gap-2 font-semibold text-primary hover:underline">প্রতারণা যাচাই করুন / Check for scams <ArrowRight className="size-4" /></Link>
  </ContentPage>;
}
