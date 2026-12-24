"use client";

import { Moon, ShieldCheck, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const { t, lang, setLang } = useLanguage();
  const { resolvedTheme, setTheme } = useTheme();
  const path = usePathname();
  const links = [
    ["/", t("যাচাই", "Check")],
    ["/attack-lab", t("অ্যাটাক ল্যাব", "Attack Lab")],
    ["/performance", t("মডেলের ফল", "Performance")],
    ["/admin", t("অ্যাডমিন", "Admin")],
  ];
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold">
          <ShieldCheck className="size-6 text-primary" aria-hidden />
          SentinelAI
        </Link>
        <nav aria-label={t("প্রধান মেনু", "Main menu")} className="order-last flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
          {links.map(([href, name]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className={cn(
                "whitespace-nowrap rounded-md px-2 py-1.5 sm:px-3 text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                path === href && "bg-secondary font-semibold text-secondary-foreground",
              )}
            >
              {name}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" lang={lang === "bn" ? "en" : "bn"} onClick={() => setLang(lang === "bn" ? "en" : "bn")}>
            {lang === "bn" ? "English" : "বাংলা"}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("আলো বা অন্ধকার থিম", "Switch light or dark theme")}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <Sun className="hidden dark:block" aria-hidden />
            <Moon className="dark:hidden" aria-hidden />
          </Button>
        </div>
      </div>
    </header>
  );
}
