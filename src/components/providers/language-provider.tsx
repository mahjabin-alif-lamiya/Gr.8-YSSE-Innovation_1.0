"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import type { Label } from "@/constants/labels";
import { ERROR } from "@/constants/labels";
import { ApiError } from "@/lib/api";

type Lang = "bn" | "en";
const KEY = "sentinel-language";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function read(): Lang {
  try {
    return localStorage.getItem(KEY) === "en" ? "en" : "bn";
  } catch {
    return "bn";
  }
}

const Context = createContext<Lang>("bn");

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(subscribe, read, () => "bn" as Lang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return <Context.Provider value={lang}>{children}</Context.Provider>;
}

export function useLanguage() {
  const lang = useContext(Context);
  return useMemo(() => {
    const t = (bn: string, en: string) => (lang === "bn" ? bn : en);
    return {
      lang,
      t,
      /** Text for a backend code. Unknown codes are shown as they are, never hidden. */
      label: (table: Record<string, Label>, code: string) => {
        const found = table[code];
        return found ? t(...found) : code;
      },
      errorText: (error: unknown) => t(...(ERROR[error instanceof ApiError ? error.code : "ERROR"] ?? ERROR.ERROR)),
      num: (value: number, digits = 0) =>
        value.toLocaleString(lang === "bn" ? "bn-BD" : "en-GB", { maximumFractionDigits: digits }),
      percent: (value: number | null, digits = 1) =>
        value === null
          ? "–"
          : value.toLocaleString(lang === "bn" ? "bn-BD" : "en-GB", { style: "percent", maximumFractionDigits: digits }),
      date: (iso: string) =>
        new Date(/Z|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`).toLocaleString(lang === "bn" ? "bn-BD" : "en-GB", {
          dateStyle: "medium",
          timeStyle: "short",
        }),
      setLang: (next: Lang) => {
        try {
          localStorage.setItem(KEY, next);
        } catch {
          /* private mode: the choice lasts until reload */
        }
        listeners.forEach((l) => l());
      },
    };
  }, [lang]);
}
