"use client";

import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import type { AlertCase, Campaign, Stats } from "@/schemas/api";
import { Campaigns } from "./campaigns";
import { CaseQueue } from "./case-queue";
import { LoginForm } from "./login-form";
import { Trends } from "./trends";

type Status = "open" | "resolved";
type Loaded = { status: Status; stats: Stats; campaigns: Campaign[]; alerts: AlertCase[] };

export function AdminView() {
  const { t, errorText } = useLanguage();
  const [user, setUser] = useState<string | null | undefined>(undefined);
  const [status, setStatus] = useState<Status>("open");
  const [data, setData] = useState<Loaded>();
  const [error, setError] = useState<unknown>();

  const load = useCallback(async () => {
    try {
      const [stats, campaigns, alerts] = await Promise.all([api.stats(), api.campaigns(), api.alerts(status)]);
      setData({ status, stats, campaigns, alerts });
      setError(undefined);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setUser(null);
      else setError(e);
    }
  }, [status]);

  useEffect(() => {
    let live = true;
    api.me().then(
      (u) => live && setUser(u.email),
      (e) => {
        if (!live) return;
        if (e instanceof ApiError && e.status === 401) setUser(null);
        else setError(e);
      },
    );
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!user) return;
    const first = setTimeout(load, 0);
    const timer = setInterval(load, 30_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [user, load]);

  // A slow answer for the other tab must never appear under this one.
  const alerts = data?.status === status ? data.alerts : undefined;
  if (user === null) return <LoginForm onDone={setUser} />;
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold">{t("যাচাইয়ের তালিকা ও প্রবণতা", "Review queue and trends")}</h1>
        {user && (
          <div className="ml-auto flex items-center gap-3 text-sm text-muted-foreground">
            {user}
            <Button size="sm" variant="outline" onClick={() => api.logout().then(() => { setData(undefined); setUser(null); }, setError)}>
              {t("লগআউট", "Sign out")}
            </Button>
          </div>
        )}
      </div>
      {error !== undefined && (
        <p role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive bg-card p-4">
          {errorText(error)}
          <Button size="sm" variant="outline" onClick={() => (user ? load() : location.reload())}>{t("আবার চেষ্টা", "Try again")}</Button>
        </p>
      )}
      {!data && error === undefined && <p aria-live="polite">{t("লোড হচ্ছে", "Loading")}</p>}
      {data && (
        <>
          <Campaigns campaigns={data.campaigns} onChanged={load} />
          <CaseQueue alerts={alerts} openCount={data.stats.open_alerts} status={status} onStatus={setStatus} onChanged={load} />
          <Trends stats={data.stats} />
        </>
      )}
    </div>
  );
}
