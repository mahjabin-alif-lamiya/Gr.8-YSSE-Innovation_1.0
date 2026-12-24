"use client";

import { useState } from "react";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

export function LoginForm({ onDone }: { onDone: (email: string) => void }) {
  const { t, errorText } = useLanguage();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mx-auto max-w-sm space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true);
        try {
          onDone((await api.login(String(form.get("email")), String(form.get("password")))).email);
        } catch (err) {
          setError(err);
          setBusy(false);
        }
      }}
    >
      <h1 className="text-3xl font-bold">{t("অ্যাডমিন লগইন", "Administrator sign in")}</h1>
      <div className="space-y-1.5">
        <Label htmlFor="email">{t("ইমেইল", "Email")}</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required className="bg-card" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">{t("পাসওয়ার্ড", "Password")}</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required className="bg-card" />
      </div>
      {error !== undefined && <p role="alert" className="text-destructive">{errorText(error)}</p>}
      <Button type="submit" size="lg" disabled={busy}>{t("লগইন করুন", "Sign in")}</Button>
    </form>
  );
}
