"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { useLanguage } from "@/components/providers/language-provider";
import { useAccount } from "@/components/providers/account-provider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
export default function Register() { const { t, errorText } = useLanguage(); const { refresh } = useAccount(); const router = useRouter(); const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState<string>(); return <div className="mx-auto max-w-md space-y-6"><h1 className="text-3xl font-bold">{t("account তৈরি করুন", "Create an account")}</h1><form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); setBusy(true); setError(undefined); try { await api.accountRegister(email, password); await refresh(); router.push("/history"); } catch (cause) { setError(String(errorText(cause))); } finally { setBusy(false); } }}><Input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /><Input type="password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} />{error && <p role="alert" className="text-destructive">{error}</p>}<Button className="w-full" disabled={busy}>{t("account তৈরি করুন", "Create account")}</Button></form><Link className="text-primary underline" href="/login">{t("ইতিমধ্যে account আছে? লগইন করুন", "Already have an account? Sign in")}</Link></div>; }
