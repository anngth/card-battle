import { useEffect, type ReactNode } from "react";
import { create } from "zustand";
import { en, vi, type MessageKey } from "./messages";

type Locale = "en" | "vi";
const storeKey = "tk-language";

function getLocale(): Locale {
  try {
    return localStorage.getItem(storeKey) === "vi" ? "vi" : "en";
  } catch {
    return "en";
  }
}

const useLocale = create<{ locale: Locale; setLocale: (locale: Locale) => void }>((set) => ({
  locale: getLocale(),
  setLocale: (locale) => {
    try { localStorage.setItem(storeKey, locale); } catch { /* Available for this session. */ }
    set({ locale });
  },
}));

export function useTranslation() {
  const locale = useLocale((state) => state.locale);
  const messages = locale === "vi" ? vi : en;
  return { locale,
    number: (value: number) => new Intl.NumberFormat(locale).format(value),
    t: (key: MessageKey, args?: Record<string, string | number>) => messages[key]
      .replace(/\{(\w+)\}/g, (placeholder, name: string) => String(args?.[name] ?? placeholder)) };
}

export function LocaleRoot({ children }: { children: ReactNode }) {
  const locale = useLocale((state) => state.locale);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return children;
}

export function LanguageSelect() {
  const { locale, setLocale } = useLocale();
  const { t } = useTranslation();
  return <select className="language-select" aria-label={t("language")} value={locale}
    onChange={(event) => setLocale(event.target.value === "vi" ? "vi" : "en")}>
    <option value="en" lang="en">English</option>
    <option value="vi" lang="vi">Tiếng Việt</option>
  </select>;
}
