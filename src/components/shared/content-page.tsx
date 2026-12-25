import type { ReactNode } from "react";
import { useLanguage } from "@/components/providers/language-provider";

export function ContentPage({ eyebrow, title, intro, children }: { eyebrow: [string, string]; title: [string, string]; intro: [string, string]; children: ReactNode }) {
  const { t } = useLanguage();
  return <div className="mx-auto max-w-5xl py-4 sm:py-8">
    <p className="text-sm font-bold tracking-[0.16em] text-primary uppercase">{t(...eyebrow)}</p>
    <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">{t(...title)}</h1>
    <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">{t(...intro)}</p>
    <div className="mt-12 space-y-8">{children}</div>
  </div>;
}

export function ContentSection({ title, body, items }: { title: [string, string]; body?: [string, string]; items?: Array<[string, string]> }) {
  const { t } = useLanguage();
  return <section className="border-t border-border pt-6">
    <h2 className="text-2xl font-bold">{t(...title)}</h2>
    {body && <p className="mt-3 max-w-3xl leading-7 text-muted-foreground">{t(...body)}</p>}
    {items && <ul className="mt-4 grid gap-3 sm:grid-cols-2">{items.map((item) => <li key={item[0]} className="rounded-xl bg-secondary/60 px-4 py-3 leading-6 text-secondary-foreground">{t(...item)}</li>)}</ul>}
  </section>;
}
