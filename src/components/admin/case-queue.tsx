"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/components/providers/language-provider";
import { Detectors, MarkedMessage, Reasons } from "@/components/shared/result-details";
import { ScoreScale, VerdictTag } from "@/components/shared/verdict";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { REPORT, SCAM_TYPE } from "@/constants/labels";
import { api } from "@/lib/api";
import type { AlertCase, Decision } from "@/schemas/api";

type Props = {
  alerts?: AlertCase[]; // undefined while loading
  openCount: number;
  status: "open" | "resolved";
  onStatus: (s: "open" | "resolved") => void;
  onChanged: () => Promise<void>;
};

export function CaseQueue({ alerts, openCount, status, onStatus, onChanged }: Props) {
  const { t, num, label, date } = useLanguage();
  const [selected, setSelected] = useState<AlertCase>();
  const decisions: Record<Decision, string> = {
    confirmed_scam: t("প্রতারণা", "Scam"),
    false_alarm: t("আসল বার্তা", "Genuine"),
    unclear: t("অস্পষ্ট", "Unclear"),
  };
  return (
    <section aria-labelledby="queue" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="queue" className="text-xl font-bold">{t("কেস", "Cases")}</h2>
        <div role="group" aria-label={t("কেসের অবস্থা", "Case status")} className="flex gap-1">
          {(["open", "resolved"] as const).map((s) => (
            <Button key={s} size="sm" variant={status === s ? "default" : "outline"} aria-pressed={status === s} onClick={() => onStatus(s)}>
              {s === "open" ? `${t("বাকি", "Open")} (${num(openCount)})` : t("সমাধান হয়েছে", "Resolved")}
            </Button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {t("যেগুলোতে পরীক্ষাগুলো একমত হয়নি, সেগুলো আগে।", "Cases where the checks disagree come first.")}
        </p>
      </div>
      {!alerts ? (
        <p aria-live="polite" className="rounded-lg border bg-card p-6 text-muted-foreground">{t("লোড হচ্ছে", "Loading")}</p>
      ) : alerts.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-muted-foreground">
          {status === "open"
            ? t("কোনো কেস বাকি নেই। ঝুঁকিপূর্ণ বার্তা এলে এখানে দেখাবে।", "No open cases. Risky messages will appear here.")
            : t("এখনো কোনো কেস সমাধান করা হয়নি।", "No case has been resolved yet.")}
        </p>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("ফল", "Verdict")}</TableHead>
                <TableHead className="text-right">{t("স্কোর", "Score")}</TableHead>
                <TableHead>{t("বার্তা", "Message")}</TableHead>
                <TableHead>{t("ধরন", "Type")}</TableHead>
                <TableHead className="text-right">{t("রিপোর্ট", "Reports")}</TableHead>
                <TableHead>{status === "open" ? t("সময়", "Received") : t("সিদ্ধান্ত", "Decision")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {alerts.map((a) => (
                <TableRow key={a.id}>
                  <TableCell><VerdictTag verdict={a.analysis.verdict} /></TableCell>
                  <TableCell className="text-right tabular-nums">{num(a.analysis.score)}</TableCell>
                  <TableCell className="max-w-72 min-w-48">
                    <button type="button" onClick={() => setSelected(a)}
                      className="block w-full truncate text-left underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-foreground">
                      {a.analysis.masked_text}
                    </button>
                  </TableCell>
                  <TableCell>{a.analysis.scam_type === "none" ? "–" : label(SCAM_TYPE, a.analysis.scam_type)}</TableCell>
                  <TableCell className="text-right tabular-nums">{num(a.report_count)}</TableCell>
                  <TableCell>{a.status === "resolved" && a.decision ? decisions[a.decision] : date(a.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Sheet open={!!selected} onOpenChange={(open) => !open && setSelected(undefined)}>
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-xl">
          {selected && (
            <CaseDetail key={selected.id} item={selected} decisions={decisions}
              onDone={async () => { setSelected(undefined); await onChanged(); }} />
          )}
        </SheetContent>
      </Sheet>
    </section>
  );
}

function CaseDetail({ item, decisions, onDone }: { item: AlertCase; decisions: Record<Decision, string>; onDone: () => Promise<void> }) {
  const { t, date, label, errorText } = useLanguage();
  const [note, setNote] = useState(item.note);
  const [busy, setBusy] = useState(false);
  const a = item.analysis;

  async function decide(decision: Decision) {
    setBusy(true);
    try {
      await api.resolve(item.id, decision, note);
      toast.success(t("সিদ্ধান্ত সংরক্ষণ হয়েছে", "Decision saved"));
      await onDone();
    } catch (error) {
      toast.error(errorText(error));
      setBusy(false);
    }
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle><VerdictTag verdict={a.verdict} className="text-2xl" /></SheetTitle>
        <SheetDescription>{date(item.created_at)}</SheetDescription>
      </SheetHeader>
      <div className="space-y-6 px-4 pb-8">
        <ScoreScale score={a.score} verdict={a.verdict} />
        <MarkedMessage result={a} />
        <Reasons reasons={a.reasons} />
        {item.reports.length > 0 && (
          <div className="space-y-3 border-t pt-5">
            <h3 className="font-semibold">{t("ব্যবহারকারীর রিপোর্ট", "User reports")}</h3>
            {item.reports.map((report, index) => (
              <div key={`${report.created_at}-${index}`} className="rounded-lg border bg-muted/30 p-3 text-sm">
                <p className="font-medium">{label(REPORT, report.reason)}</p>
                {report.comment && <p className="mt-1 text-muted-foreground">{report.comment}</p>}
                <p className="mt-1 text-xs text-muted-foreground">{date(report.created_at)}</p>
              </div>
            ))}
          </div>
        )}
        <div>
          <h3 className="mb-2 font-semibold">{t("কোন পরীক্ষা কী বলেছে", "What each check said")}</h3>
          <Detectors detectors={a.detectors} />
        </div>
        <div className="space-y-2 border-t pt-5">
          <Label htmlFor="note" className="font-semibold">{t("নোট", "Note")}</Label>
          <Textarea id="note" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
          <p className="text-sm text-muted-foreground">
            {t(
              "“প্রতারণা” দিলে লিংকটি ক্ষতিকর তালিকায় যাবে। “আসল বার্তা” দিলে তালিকা থেকে বাদ যাবে।",
              "“Scam” adds the link to the threat list. “Genuine” removes it.",
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(decisions) as Decision[]).map((d) => (
              <Button key={d} disabled={busy} onClick={() => decide(d)}
                variant={d === "confirmed_scam" ? "destructive" : "outline"}>
                {decisions[d]}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
