"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLanguage } from "@/components/providers/language-provider";
import { VERDICT_STYLE, VerdictTag } from "@/components/shared/verdict";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SCAM_TYPE, VERDICT } from "@/constants/labels";
import type { Stats, Verdict } from "@/schemas/api";

const ORDER: Verdict[] = ["low_risk", "needs_review", "suspicious", "high_risk"];
const COLOR: Record<Verdict, string> = {
  low_risk: "var(--low)", needs_review: "var(--review)", suspicious: "var(--suspicious)", high_risk: "var(--high)",
};

/** Every day of the last two weeks, so quiet days show as gaps and not as missing time. */
function fillDays(rows: Stats["by_day"]) {
  const found = new Map(rows.map((r) => [r.date, r]));
  return Array.from({ length: 14 }, (_, i) => {
    const date = new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10);
    return found.get(date) ?? { date, low_risk: 0, needs_review: 0, suspicious: 0, high_risk: 0 };
  });
}

export function Trends({ stats }: { stats: Stats }) {
  const { t, num, label, lang } = useLanguage();
  const days = fillDays(stats.by_day);
  const types = Object.entries(stats.by_scam_type).sort((a, b) => b[1] - a[1]);
  const most = Math.max(1, ...types.map(([, n]) => n));
  const short = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

  if (stats.total === 0) {
    return <p className="rounded-lg border bg-card p-6 text-muted-foreground">{t("গত ৩০ দিনে কোনো বার্তা যাচাই হয়নি।", "No messages were checked in the last 30 days.")}</p>;
  }
  return (
    <section aria-labelledby="trends" className="space-y-5">
      <h2 id="trends" className="text-xl font-bold">{t("প্রবণতা", "Trends")}</h2>
      <p className="text-lg">
        {t(`গত ${num(stats.days)} দিনে ${num(stats.total)}টি বার্তা যাচাই হয়েছে। ক্ষতিকর তালিকায় ${num(stats.blocklist_size)}টি ঠিকানা আছে।`,
          `${num(stats.total)} messages checked in the last ${num(stats.days)} days. The threat list holds ${num(stats.blocklist_size)} addresses.`)}
      </p>
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <figure className="min-w-0 rounded-lg border bg-card p-5">
          <figcaption className="font-semibold">{t("প্রতিদিনের যাচাই, শেষ ১৪ দিন", "Checks per day, last 14 days")}</figcaption>
          <ul className="my-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {ORDER.map((v) => (
              <li key={v} className="flex items-center gap-1.5">
                <span className={`size-3 rounded-sm ${VERDICT_STYLE[v].fill}`} aria-hidden />
                {t(...VERDICT[v].name)} <span className="tabular-nums text-muted-foreground">{num(stats.by_verdict[v] ?? 0)}</span>
              </li>
            ))}
          </ul>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={days} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="date" tickFormatter={short} tickLine={false} axisLine={{ stroke: "var(--input)" }} minTickGap={24}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <YAxis allowDecimals={false} width={36} tickLine={false} axisLine={false} tickFormatter={(v: number) => num(v)}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <Tooltip cursor={{ fill: "var(--muted)" }} labelFormatter={(d) => short(String(d))}
                  formatter={(value, name) => [num(Number(value)), t(...VERDICT[name as Verdict].name)]}
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }}
                  labelStyle={{ color: "var(--popover-foreground)" }} itemStyle={{ color: "var(--popover-foreground)" }} />
                {ORDER.map((v) => (
                  <Bar key={v} dataKey={v} stackId="day" fill={COLOR[v]} stroke="var(--card)" strokeWidth={2} maxBarSize={28} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer">{t("সারণিতে দেখুন", "Show as a table")}</summary>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("তারিখ", "Date")}</TableHead>
                  {ORDER.map((v) => <TableHead key={v} className="text-right"><VerdictTag verdict={v} /></TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.by_day.map((d) => (
                  <TableRow key={d.date}>
                    <TableCell>{short(d.date)}</TableCell>
                    {ORDER.map((v) => <TableCell key={v} className="text-right tabular-nums">{num(d[v])}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </details>
        </figure>
        <figure className="rounded-lg border bg-card p-5">
          <figcaption className="font-semibold">{t("কোন ধরনের প্রতারণা", "Scam types")}</figcaption>
          {types.length === 0 && <p className="mt-3 text-muted-foreground">{t("এখনো কিছু ধরা পড়েনি।", "None caught yet.")}</p>}
          <ul className="mt-4 space-y-3">
            {types.map(([type, n]) => (
              <li key={type}>
                <div className="flex justify-between gap-3"><span>{label(SCAM_TYPE, type)}</span><span className="tabular-nums">{num(n)}</span></div>
                <div className="mt-1 h-2 rounded-r bg-primary" style={{ width: `${(100 * n) / most}%` }} aria-hidden />
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </section>
  );
}
