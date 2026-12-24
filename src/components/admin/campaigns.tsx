"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/components/providers/language-provider";
import { VerdictTag } from "@/components/shared/verdict";
import { Button } from "@/components/ui/button";
import { SCAM_TYPE } from "@/constants/labels";
import { api } from "@/lib/api";
import type { Campaign, Decision } from "@/schemas/api";

const SHOWN_HOSTS = 6;

/** Open cases that are really one scam sent to many people. One decision settles them all. */
export function Campaigns({ campaigns, onChanged }: { campaigns: Campaign[]; onChanged: () => Promise<void> }) {
  const { t, num, label, date, errorText } = useLanguage();
  const [busy, setBusy] = useState(false);
  if (!campaigns.length) return null;

  async function decide(c: Campaign, decision: Decision) {
    setBusy(true);
    try {
      const { resolved } = await api.resolveCampaign(c.alert_ids, decision);
      toast.success(t(`${num(resolved)}টি কেস একসঙ্গে সমাধান হয়েছে`, `${num(resolved)} cases resolved together`));
      await onChanged();
    } catch (error) {
      toast.error(errorText(error));
    }
    setBusy(false);
  }

  return (
    <section aria-labelledby="campaigns" className="space-y-4">
      <div>
        <h2 id="campaigns" className="text-xl font-bold">{t("একই প্রতারণা, অনেক বার্তা", "One scam, many messages")}</h2>
        <p className="text-sm text-muted-foreground">
          {t(
            "একই লিংক বা প্রায় একই লেখা। “সবগুলো প্রতারণা” দিলে পরের জন লিংক বদলানো বার্তা পেলেও সতর্ক হবেন।",
            "Same link or nearly the same words. Mark all as scam and the next person is warned, even if the link has changed.",
          )}
        </p>
      </div>
      <ul className="divide-y rounded-lg border bg-card">
        {campaigns.map((c) => (
          <li key={c.alert_ids[0]} className="grid gap-4 p-5 sm:grid-cols-[6rem_minmax(0,1fr)]">
            <p>
              <span className="block text-4xl leading-none font-bold tabular-nums">{num(c.count)}</span>
              <span className="text-sm text-muted-foreground">{t("বার যাচাই", "checks")}</span>
            </p>
            <div className="min-w-0 space-y-3">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <VerdictTag verdict={c.verdict} />
                {c.scam_type !== "none" && <span>{label(SCAM_TYPE, c.scam_type)}</span>}
                <span className="text-muted-foreground">{t("প্রথম", "First")} {date(c.first_seen)}, {t("শেষ", "last")} {date(c.last_seen)}</span>
              </p>
              <p className="line-clamp-3 break-words">{c.sample}</p>
              {c.hosts.length > 0 && (
                <p className="text-sm break-words">
                  <span className="text-muted-foreground">{t(`${num(c.hosts.length)}টি ঠিকানা: `, `${num(c.hosts.length)} ${c.hosts.length === 1 ? "address" : "addresses"}: `)}</span>
                  {c.hosts.slice(0, SHOWN_HOSTS).map((h) => h.replaceAll(".", "[.]")).join(", ")}
                  {c.hosts.length > SHOWN_HOSTS && ` +${num(c.hosts.length - SHOWN_HOSTS)}`}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="destructive" disabled={busy} onClick={() => decide(c, "confirmed_scam")}>{t("সবগুলো প্রতারণা", "All are scams")}</Button>
                <Button variant="outline" disabled={busy} onClick={() => decide(c, "false_alarm")}>{t("সবগুলো আসল", "All are genuine")}</Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
