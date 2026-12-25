"use client";

import { useState } from "react";
import { LogIn, Menu, Moon, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useAccount } from "@/components/providers/account-provider";

type NavItem = {
  label: string;
  href?: string;
};

export function SiteHeader() {
  const { t, lang, setLang, errorText } = useLanguage();
  const { resolvedTheme, setTheme } = useTheme();
  const { account, logout } = useAccount();
  const path = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isDark = resolvedTheme === "dark";
  const links: NavItem[] = [
    { href: "/", label: t("হোম", "Home") },
    { href: "/#how-it-works", label: t("কীভাবে কাজ করে", "How It Works") },
    { href: "/analyze", label: t("প্রতারণা যাচাই", "Scam Check") },
    { href: "/safety-guide", label: t("নিরাপত্তা নির্দেশিকা", "Safety Guide") },
    { href: "/help-support", label: t("সহায়তা", "Help & Support") },
  ];

  const isActive = (href: string) =>
    href === "/"
      ? path === "/"
      : !href.includes("#") && (path === href || path.startsWith(`${href}/`));

  const comingSoon = t("শীঘ্রই আসছে", "Coming soon");

  const languageSwitch = (fullWidth = false) => (
    <div
      role="group"
      aria-label={t("ভাষা নির্বাচন", "Language selection")}
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-background p-1",
        fullWidth && "flex w-full",
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        lang="en"
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
        className={cn(
          "h-7 rounded-full px-2.5 text-xs font-bold tracking-wide transition-colors",
          fullWidth && "flex-1",
          lang === "en"
            ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary hover:text-primary-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        )}
      >
        EN
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        lang="bn"
        aria-pressed={lang === "bn"}
        onClick={() => setLang("bn")}
        className={cn(
          "h-7 rounded-full px-2.5 text-xs font-bold transition-colors",
          fullWidth && "flex-1",
          lang === "bn"
            ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary hover:text-primary-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        )}
      >
        বাংলা
      </Button>
    </div>
  );

  const themeButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-9 rounded-full border border-border bg-background text-foreground hover:bg-accent"
      aria-label={t("আলো বা অন্ধকার থিম", "Switch light or dark theme")}
      title={t("থিম", "Theme")}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      <Sun className="hidden size-[18px] dark:block" aria-hidden />
      <Moon className="size-[18px] dark:hidden" aria-hidden />
    </Button>
  );

  const accountLinks = (fullWidth = false) => (
    <div className="flex items-center gap-2">
      <Button asChild size="sm" variant="ghost" className={cn("rounded-full font-semibold", fullWidth && "h-11 flex-1")}>
        <Link href="/history" onClick={() => setMobileOpen(false)}>{t("ইতিহাস", "History")}</Link>
      </Button>
      <Button
        size="sm"
        variant="outline"
        className={cn(fullWidth && "h-11 flex-1")}
        onClick={() => logout().then(() => setMobileOpen(false), (error) => toast.error(errorText(error)))}
      >
        {t("লগআউট", "Log out")}
      </Button>
    </div>
  );

  const loginButton = (fullWidth = false) => (
    <Button
      asChild
      size="sm"
      className={cn(
        "h-9 rounded-full border-0 bg-[linear-gradient(100deg,#0F766E,#06B6D4)] px-4 text-sm font-semibold text-white shadow-sm",
        fullWidth && "h-11 w-full rounded-xl text-[15px]",
      )}
    >
      <Link href="/login" onClick={() => setMobileOpen(false)}>
        <LogIn className="size-4" aria-hidden />
        {t("লগইন", "Login")}
      </Link>
    </Button>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card shadow-[0_1px_3px_rgba(16,38,58,0.06)] dark:shadow-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(8,127,130,0.45),transparent)] dark:bg-[linear-gradient(90deg,transparent,rgba(101,208,194,0.5),transparent)]"
      />
      <div className="mx-auto flex h-[76px] max-w-7xl items-center gap-3 px-4 sm:gap-4 sm:px-6 xl:grid xl:grid-cols-[1fr_auto_1fr] xl:gap-6 xl:px-8">
        <Link
          href="/"
          aria-label={t("SentinelAI হোম", "SentinelAI home")}
          className="group inline-flex shrink-0 items-center gap-2.5 justify-self-start rounded-xl"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- local brand SVG */}
          <img src="/images/sentinel-logo.svg" alt="" className="size-11 shrink-0 transition-transform duration-200 group-hover:scale-105" />
          <span className="flex min-w-0 flex-col leading-none">
            <span className="whitespace-nowrap text-[19px] font-extrabold tracking-[-0.03em] text-[#0F172A] dark:text-white sm:text-xl">
              Sentinel<span className="text-primary">AI</span>
            </span>
            <span className="mt-1 whitespace-nowrap text-[10px] font-bold tracking-[0.08em] text-[#0F766E] dark:text-[#8BE3C8] sm:text-[11px]">
              {t("ডিজিটাল নিরাপত্তায় আপনার সঙ্গী", "Your Digital Safety Companion")}
            </span>
          </span>
        </Link>

        <nav
          aria-label={t("প্রধান মেনু", "Main menu")}
          className="hidden items-center justify-center gap-0.5 justify-self-center xl:flex"
        >
          {links.map((item) => {
            if (!item.href) {
              return (
                <span
                  key={item.label}
                  aria-disabled="true"
                  title={comingSoon}
                  className="inline-flex h-10 cursor-not-allowed items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium text-muted-foreground/80"
                >
                  {item.label}
                  <span className="hidden rounded-full border border-border px-1.5 py-px text-[9px] font-semibold uppercase tracking-wider text-muted-foreground 2xl:inline-block">
                    {t("শীঘ্রই", "Soon")}
                  </span>
                </span>
              );
            }

            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-10 items-center whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors",
                  active
                    ? "bg-secondary font-semibold text-secondary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="sr-only"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 xl:ml-0 xl:justify-self-end">
          <div className="hidden sm:block">{languageSwitch()}</div>
          {themeButton}
          <div className="hidden sm:block">{account ? accountLinks() : loginButton()}</div>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 rounded-full border border-border bg-background text-foreground hover:bg-accent xl:hidden"
                aria-label={t("মেনু খুলুন", "Open menu")}
              >
                <Menu className="size-[18px]" aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              showCloseButton={false}
              className="w-[min(23rem,90vw)] gap-0 border-border bg-background p-0 sm:max-w-sm"
            >
              <SheetHeader className="relative space-y-0 border-b border-border bg-card p-5 pr-14 text-left">
                <SheetTitle className="sr-only">
                  {t("নেভিগেশন মেনু", "Navigation menu")}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  {t("প্রধান পাতা ও নিয়ন্ত্রণ", "Main pages and controls")}
                </SheetDescription>
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  aria-label={t("SentinelAI হোম", "SentinelAI home")}
                  className="group inline-flex w-fit items-center gap-2.5 rounded-xl"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local brand SVG */}
                  <img src="/images/sentinel-logo.svg" alt="" className="size-11 shrink-0" />
                  <span className="flex min-w-0 flex-col leading-none">
                    <span className="text-[17px] font-bold tracking-[-0.02em] text-foreground">
                      Sentinel<span className="text-primary">AI</span>
                    </span>
                    <span className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
                      {t("ডিজিটাল প্রতারণা প্রতিরোধ", "Digital scam protection")}
                    </span>
                  </span>
                </Link>
                <SheetClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-4 top-4 size-9 rounded-full border border-border bg-background text-foreground hover:bg-accent"
                    aria-label={t("মেনু বন্ধ করুন", "Close menu")}
                  >
                    <X className="size-[18px]" aria-hidden />
                  </Button>
                </SheetClose>
              </SheetHeader>

              <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
                <nav
                  aria-label={t("মোবাইল মেনু", "Mobile menu")}
                  className="flex flex-col gap-1"
                >
                  {links.map((item) => {
                    if (!item.href) {
                      return (
                        <span
                          key={item.label}
                          aria-disabled="true"
                          title={comingSoon}
                          className="flex h-11 cursor-not-allowed items-center justify-between rounded-xl px-3.5 text-[15px] font-medium text-muted-foreground/80"
                        >
                          {item.label}
                          <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {t("শীঘ্রই", "Soon")}
                          </span>
                        </span>
                      );
                    }

                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative flex h-11 items-center rounded-xl px-3.5 text-[15px] font-medium transition-colors",
                          active
                            ? "bg-secondary font-semibold text-secondary-foreground"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-2.5 left-0 w-0.5 rounded-full bg-primary"
                          />
                        )}
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>

                <div className="mt-auto space-y-3 border-t border-border pt-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      {t("ভাষা", "Language")}
                    </span>
                    {languageSwitch(true)}
                  </div>
                  {account ? accountLinks(true) : loginButton(true)}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
