"use client";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("পাতাটি দেখানো যায়নি", "This page could not be shown")}</h1>
      <Button onClick={() => retry()}>{t("আবার চেষ্টা করুন", "Try again")}</Button>
    </div>
  );
}
