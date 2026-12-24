"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SCAM_TYPE, type Label } from "@/constants/labels";
import { api, ApiError } from "@/lib/api";
import type { Metrics, Scores } from "@/schemas/api";

const EDITS: Record<string, Label> = {
  typo: ["বানান ভুল", "Typos"],
  lookalike_letters: ["দেখতে এক রকম অক্ষর", "Lookalike letters"],
  invisible_characters: ["অদৃশ্য অক্ষর", "Invisible characters"],
  extra_spaces: ["শব্দ ভাঙা", "Broken words"],
  shortened_link: ["ছোট লিংক", "Short link"],
};

export function PerformanceView() {
  const { t, errorText } = useLanguage();
  const [data, setData] = useState<Metrics>();
  const [error, setError] = useState<unknown>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    api.metrics().then((m) => live && (setData(m), setError(undefined)), (e) => live && setError(e));
    return () => { live = false; };
  }, [attempt]);

  if (error !== undefined) {
    const missing = error instanceof ApiError && error.code === "METRICS_MISSING";
    return (
      <div className="space-y-4">
        <p role="alert" className="text-lg">
          {missing ? t("এখনো কোনো পরীক্ষার ফল নেই। আগে মডেল ট্রেন করুন।", "There are no test results yet. Train the models first.") : errorText(error)}
        </p>
        <Button onClick={() => setAttempt(attempt + 1)}>{t("আবার চেষ্টা", "Try again")}</Button>
      </div>
    );
  }
  return data ? <Results m={data} /> : <p aria-live="polite">{t("লোড হচ্ছে", "Loading")}</p>;
}

function Results({ m }: { m: Metrics }) {
  const { t, num, percent, label, date } = useLanguage();
  const main = m.systems.full_system.warned;
  const systems: [string, Scores][] = [
    [t("শুধু নিয়ম", "Rules only"), m.systems.rules_only],
    [t("শুধু লেখার মডেল", "Text model only"), m.systems.text_model_only],
    [t("পুরো সিস্টেম, যেকোনো সতর্কতা", "Full system, any warning"), main],
    [t("পুরো সিস্টেম, শুধু উচ্চ ঝুঁকি", "Full system, high risk only"), m.systems.full_system.high_risk],
    [t("শুধু লিংকের মডেল (ঠিকানা)", "Link model only (addresses)"), m.link_model.at_fpr_cap],
  ];
  const edits = Object.entries(m.edit_test).flatMap(([k, v]) => (typeof v === "object" ? [[k, v] as const] : []));
  const worst = Math.max(...edits.map(([, v]) => v.drop_points));
  const head = "text-right";
  const cell = "text-right tabular-nums";

  return (
    <div className="space-y-12">
      <div className="max-w-3xl space-y-3">
        <h1 className="text-3xl leading-tight font-bold sm:text-4xl">
          {t(`${num(main.tp + main.fn)}টি প্রতারণার মধ্যে ${num(main.tp)}টিতে সতর্ক করেছে`, `Warned on ${num(main.tp)} of ${num(main.tp + main.fn)} scams`)}
        </h1>
        <p className="text-lg">
          {t(`একই পরীক্ষায় ${num(main.fp + main.tn)}টি আসল বার্তার মধ্যে ${num(main.fp)}টিতে ভুল সতর্কতা দিয়েছে (${percent(main.fpr)})।`,
            `In the same test it wrongly warned on ${num(main.fp)} of ${num(main.fp + main.tn)} genuine messages (${percent(main.fpr)}).`)}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("মডেল", "Model")} {m.model_version}, {date(m.evaluated_at)}
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t("কোন অংশ কতটা কাজ করে", "What each part contributes")}</h2>
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("সিস্টেম", "System")}</TableHead>
                <TableHead className={head}>{t("পরীক্ষার সংখ্যা", "Tested")}</TableHead>
                <TableHead className={head}>Precision</TableHead>
                <TableHead className={head}>Recall</TableHead>
                <TableHead className={head}>F1</TableHead>
                <TableHead className={head}>{t("ভুল সতর্কতা", "False alarms")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {systems.map(([name, s]) => (
                <TableRow key={name} className={s === main ? "bg-secondary font-semibold" : undefined}>
                  <TableCell className="min-w-48 whitespace-normal">{name}</TableCell>
                  <TableCell className={cell}>{num(s.n)}</TableCell>
                  <TableCell className={cell}>{percent(s.precision)}</TableCell>
                  <TableCell className={cell}>{percent(s.recall)}</TableCell>
                  <TableCell className={cell}>{percent(s.f1)}</TableCell>
                  <TableCell className={cell}>{percent(s.fpr)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t("পুরো সিস্টেমের হিসাব", "Confusion matrix, full system")}</h2>
          <table className="w-full border-separate border-spacing-1 text-center">
            <thead className="text-sm text-muted-foreground">
              <tr><td /><th scope="col" className="font-normal">{t("সতর্ক করেছে", "Warned")}</th><th scope="col" className="font-normal">{t("কম ঝুঁকি বলেছে", "Said low risk")}</th></tr>
            </thead>
            <tbody>
              {([[t("আসলে প্রতারণা", "Really a scam"), main.tp, main.fn, true], [t("আসলে ঠিক বার্তা", "Really genuine"), main.fp, main.tn, false]] as const).map(([name, a, b, scam]) => (
                <tr key={name}>
                  <th scope="row" className="pr-2 text-left text-sm font-normal">{name}</th>
                  {[a, b].map((v, i) => {
                    const right = scam === (i === 0);
                    return (
                      <td key={i} className={`rounded-md border-2 bg-card p-4 ${right ? "border-low" : "border-high"}`}>
                        <span className="text-2xl font-bold tabular-nums">{num(v)}</span>
                        <span className="block text-xs text-muted-foreground">{right ? t("ঠিক", "Correct") : t("ভুল", "Wrong")}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t("আগে না দেখা প্রতারণা", "Scams it had never seen")}</h2>
          <p>{t("এক ধরনের প্রতারণা ট্রেনিং থেকে পুরো সরিয়ে তারপর সেটাই ধরতে দেওয়া হয়েছে।", "One scam type was removed from training, then used as the test.")}</p>
          <ul className="space-y-2">
            {Object.entries(m.unseen_scam_type).map(([type, v]) => (
              <li key={type} className="border-b pb-2">
                <span className="font-semibold">{label(SCAM_TYPE, type)}</span>{" "}
                {t(`${num(v.n)}টির ${percent(v.recall, 0)} ধরেছে। শুধু নিয়ম ধরত ${percent(v.rules_recall, 0)}।`,
                  `${percent(v.recall, 0)} of ${num(v.n)} caught. Rules alone: ${percent(v.rules_recall, 0)}.`)}
              </li>
            ))}
            {m.fresh_links?.recall_score_at_least_40 != null && (
              <li>
                <span className="font-semibold">{t("সেদিনের নতুন ফিশিং লিংক", "Phishing links from that day")}</span>{" "}
                {t(`${num(m.fresh_links.n)}টির ${percent(m.fresh_links.recall_score_at_least_40, 0)} শুধু ঠিকানা দেখে ধরেছে।`,
                  `${percent(m.fresh_links.recall_score_at_least_40, 0)} of ${num(m.fresh_links.n)} caught from the address alone.`)}
              </li>
            )}
          </ul>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">
          {t(`প্রতারক মেসেজ বদলালে recall সর্বোচ্চ ${num(worst, 1)} পয়েন্ট কমে`, `When a scammer edits the message, recall falls by at most ${num(worst, 1)} points`)}
        </h2>
        <div className="max-w-xl rounded-lg border bg-card">
          <Table>
            <TableHeader><TableRow><TableHead>{t("বদল", "Edit")}</TableHead><TableHead className={head}>Recall</TableHead></TableRow></TableHeader>
            <TableBody>
              <TableRow><TableCell>{t("কোনো বদল নেই", "No edit")}</TableCell><TableCell className={cell}>{percent(m.edit_test.original)}</TableCell></TableRow>
              {edits.map(([k, v]) => (
                <TableRow key={k}><TableCell>{label(EDITS, k)}</TableCell><TableCell className={cell}>{percent(v.recall)}</TableCell></TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="max-w-3xl space-y-3">
        <h2 className="text-xl font-bold">{t("সীমাবদ্ধতা", "Limits")}</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>{t(`পরীক্ষায় প্রতারণার বার্তা মাত্র ${num(main.tp + main.fn)}টি, তাই শতাংশে কিছুটা এদিক-ওদিক হতে পারে।`, `The test holds only ${num(main.tp + main.fn)} scams, so the percentages can shift.`)}</li>
          {m.note?.startsWith("Second reading") && <li>{t("পরীক্ষার সেটটি দুবার দেখা হয়েছে। প্রথমবার ভুল সতর্কতা বেশি ছিল, পরে আলাদা যাচাই সেট দিয়ে ঠিক করা হয়।", "The test set was read twice. The first run had too many false alarms, which were fixed using the separate validation set.")}</li>}
          <li>{t("আসল ব্যাংকের বাংলা এসএমএস অনেক সময় “যাচাই দরকার” দেখায়, কারণ এমন ডেটা পাওয়া যায়নি।", "Genuine Bangla bank SMS are often marked “Needs review”, because no public data covers them.")}</li>
          <li>{t("ব্যাংকের বার্তা ও Banglish শেখাতে কিছু হাতে লেখা উদাহরণ ব্যবহার করা হয়েছে। সেগুলো এই ফলের মধ্যে নেই।", "Some written examples were used to teach bank notices and Banglish. They are not part of these results.")}</li>
          {m.link_shortcut_check && (
            <li>{t(`লিংকের ডেটাসেটে শুধু ঠিকানার ফরম্যাট দেখেই ${percent(m.link_shortcut_check.f1, 0)} F1 আসে। তাই মডেলকে শুধু মূল ঠিকানা দেখানো হয়, স্কোর কম এলেও।`,
              `In the link dataset, formatting alone gives ${percent(m.link_shortcut_check.f1, 0)} F1. The model therefore sees only the registered domain, even though it scores lower.`)}</li>
          )}
          <li>{t("ফোন কল, ছবি ও ফাইল যাচাই করা হয় না।", "Calls, images and files are not checked.")}</li>
        </ul>
      </section>
    </div>
  );
}
