"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";

export function ReportForm({ analysisId }: { analysisId: string }) {
  const { t, errorText } = useLanguage();
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const options = [
    ["scam", t("এটি প্রতারণা", "This is a scam")],
    ["false_alarm", t("এটি আসল বার্তা, ভুল সতর্কতা দেখিয়েছে", "This is genuine, the warning is wrong")],
    ["missed_scam", t("এটি প্রতারণা, কিন্তু ধরতে পারেনি", "This is a scam, but it was missed")],
  ];

  if (state === "sent") {
    return <p role="status" className="font-semibold">{t("ফ্রড টিমের তালিকায় যোগ হয়েছে। একজন মানুষ এটি দেখবেন।", "Added to the fraud team’s list. A person will look at it.")}</p>;
  }
  return (
    <details>
      <summary className="cursor-pointer font-semibold">{t("ফ্রড টিমকে জানান", "Send to the fraud team")}</summary>
      <form
        className="mt-3 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setState("sending");
          try {
            await api.report(analysisId, reason, comment);
            setState("sent");
          } catch (error) {
            toast.error(errorText(error));
            setState("idle");
          }
        }}
      >
        <RadioGroup value={reason} onValueChange={setReason} aria-label={t("রিপোর্টের কারণ", "Reason")}>
          {options.map(([value, name]) => (
            <div key={value} className="flex items-center gap-2">
              <RadioGroupItem value={value} id={`reason-${value}`} />
              <Label htmlFor={`reason-${value}`} className="text-base font-normal">{name}</Label>
            </div>
          ))}
        </RadioGroup>
        <div className="space-y-1">
          <Label htmlFor="comment">{t("আর কিছু জানাতে চান? (না লিখলেও চলবে)", "Anything to add? (optional)")}</Label>
          <Textarea id="comment" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} />
        </div>
        <Button type="submit" disabled={!reason || state === "sending"}>{t("পাঠান", "Send")}</Button>
      </form>
    </details>
  );
}
