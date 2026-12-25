"use client";
import Link from "next/link";
import { ContentPage, ContentSection } from "@/components/shared/content-page";

export default function HelpSupportPage() {
  return <ContentPage eyebrow={["সহায়তা", "Support"]} title={["SentinelAI কীভাবে ব্যবহার করবেন", "How to use SentinelAI"]} intro={["সন্দেহজনক মেসেজ বা লিংক বুঝতে এবং নিরাপদ পরবর্তী পদক্ষেপ নিতে এই নির্দেশনা অনুসরণ করুন।", "Use these guidelines to understand suspicious messages and choose safer next steps."]}>
    <ContentSection title={["কীভাবে শুরু করবেন", "Getting started"]} items={[["Scam Check-এ মেসেজ বা লিংক দিন", "Paste a message or link into Scam Check"], ["Risk verdict ও কারণ পড়ুন", "Review the risk verdict and reasons"], ["Recommended safety action অনুসরণ করুন", "Follow the recommended safety action"], ["প্রয়োজনে report করুন", "Report it when appropriate"]]} />
    <ContentSection title={["ফলাফল ভুল মনে হলে", "If the result seems wrong"]} body={["ফলাফল একটি সহায়ক risk signal, নিশ্চিত রায় নয়। মেসেজের context বিবেচনা করুন এবং প্রয়োজনে একজন trusted person বা service provider-এর official support-এর সঙ্গে কথা বলুন।", "The result is a helpful risk signal, not a guaranteed verdict. Consider the context and contact an official service provider when needed."]} />
    <ContentSection title={["সাধারণ প্রশ্ন", "Frequently asked questions"]} items={[["লিংক কি খোলা হয়? না, submitted URL text হিসেবে বিশ্লেষণ করা হয়।", "Are links opened? No. Submitted URLs are analyzed as text."], ["Login ছাড়া check করা যাবে? হ্যাঁ, guest analysis available।", "Can I check without login? Yes, guest analysis is available."], ["ফল কি নিশ্চিত? না, এটি explainable risk assessment।", "Is the result certain? No. It is an explainable risk assessment."], ["Private history কোথায়? Account sign-in-এর পর explicit save করতে হয়।", "Where is private history? Sign in and explicitly save a result."]]} />
    <Link href="/privacy" className="font-semibold text-primary hover:underline">Privacy information / গোপনীয়তা তথ্য</Link>
  </ContentPage>;
}
