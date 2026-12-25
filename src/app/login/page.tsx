"use client";

import { useState } from "react";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthLayout } from "@/components/auth/auth-layout";
import { useAccount } from "@/components/providers/account-provider";
import { useLanguage } from "@/components/providers/language-provider";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function Login() {
  const { t, errorText } = useLanguage(); const { refresh } = useAccount(); const router = useRouter();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [show, setShow] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState<string>();
  async function submit(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); if (busy) return; setBusy(true); setError(undefined); try { await api.accountLogin(email, password); await refresh(); router.push("/history"); } catch (cause) { setError(String(errorText(cause))); } finally { setBusy(false); } }
  return <AuthLayout mode="login"><div><p className="text-sm font-semibold text-primary">{t("স্বাগতম", "Welcome back")}</p><h1 className="mt-2 text-3xl font-bold tracking-tight">{t("আবার দেখা হয়ে ভালো লাগছে", "Welcome back")}</h1><p className="mt-3 text-muted-foreground">{t("আপনার ব্যক্তিগত ইতিহাস দেখতে সাইন ইন করুন।", "Sign in to access your private history.")}</p></div><form className="mt-8 space-y-5" onSubmit={submit} noValidate><div className="space-y-2"><label htmlFor="login-email" className="text-sm font-semibold">{t("ইমেইল", "Email address")}</label><div className="relative"><Mail className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="login-email" name="email" type="email" autoComplete="email" required placeholder="name@example.com" className="pl-10" value={email} onChange={(e) => setEmail(e.target.value)} /></div></div><div className="space-y-2"><label htmlFor="login-password" className="text-sm font-semibold">{t("পাসওয়ার্ড", "Password")}</label><div className="relative"><LockKeyhole className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="login-password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required minLength={8} maxLength={128} placeholder={t("আপনার পাসওয়ার্ড লিখুন", "Enter your password")} className="pl-10 pr-10" value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" onClick={() => setShow((value) => !value)} className="absolute right-3 top-2.5 text-muted-foreground" aria-label={show ? t("পাসওয়ার্ড লুকান", "Hide password") : t("পাসওয়ার্ড দেখান", "Show password")}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div></div>{error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}<Button className="h-11 w-full rounded-xl bg-[linear-gradient(100deg,#0F766E,#06B6D4)] text-white" disabled={busy}>{busy ? t("সাইন ইন হচ্ছে...", "Signing in...") : t("সাইন ইন করুন", "Sign in")}</Button></form><div className="mt-7 space-y-3 text-center text-sm"><p className="text-muted-foreground">{t("অ্যাকাউন্ট নেই?", "New to SentinelAI?")} <Link className="font-semibold text-primary underline-offset-4 hover:underline" href="/register">{t("অ্যাকাউন্ট তৈরি করুন", "Create an account")}</Link></p><Link className="font-medium text-muted-foreground hover:text-primary" href="/analyze">{t("অতিথি হিসেবে চালিয়ে যান", "Continue as guest")}</Link></div></AuthLayout>;
}
