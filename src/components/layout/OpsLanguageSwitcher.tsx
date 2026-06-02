"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { opsT } from "@/i18n/ops";
import { normalizeLocale, supportedLocales } from "@/lib/i18n";

const languageLabels = {
  fr: "FR",
  en: "EN",
  zh: "ZH"
} as const;

function localizedHref(pathname: string, search: string, locale: string) {
  const segments = pathname.split("/");
  if (supportedLocales.includes(segments[1] as (typeof supportedLocales)[number])) {
    segments[1] = locale;
  } else {
    segments.splice(1, 0, locale);
  }
  const path = segments.join("/") || `/${locale}`;
  return search ? `${path}?${search}` : path;
}

export function OpsLanguageSwitcher({ locale }: { locale: string }) {
  const pathname = usePathname() || `/${normalizeLocale(locale)}`;
  const searchParams = useSearchParams();
  const search = searchParams?.toString() ?? "";
  const normalizedLocale = normalizeLocale(locale);

  return (
    <nav className="ops-language-switcher" aria-label={opsT(locale, "language")}>
      {supportedLocales.map((option) => (
        <Link
          className={option === normalizedLocale ? "pill pill-active" : "pill"}
          href={localizedHref(pathname, search, option)}
          key={option}
        >
          {languageLabels[option]}
        </Link>
      ))}
    </nav>
  );
}
