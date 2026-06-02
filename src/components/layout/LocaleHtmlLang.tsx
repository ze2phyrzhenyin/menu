"use client";

import { useEffect } from "react";
import { normalizeLocale } from "@/lib/i18n";

export function LocaleHtmlLang({ locale }: { locale: string }) {
  useEffect(() => {
    document.documentElement.lang = normalizeLocale(locale);
  }, [locale]);

  return null;
}
