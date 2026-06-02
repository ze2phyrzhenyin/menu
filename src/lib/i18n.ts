import { dictionaries, type DictionaryKey } from "@/i18n/dictionaries";

export const supportedLocales = ["fr", "en", "zh"] as const;
export const defaultLocale = "fr";

export type Locale = (typeof supportedLocales)[number];

export interface TranslationLike {
  locale: string;
  [key: string]: unknown;
}

export function normalizeLocale(locale: string | null | undefined): Locale {
  return supportedLocales.includes(locale as Locale) ? (locale as Locale) : defaultLocale;
}

export function getFallbackLocale(locale: string | null | undefined): Locale {
  const normalized = normalizeLocale(locale);
  return normalized === defaultLocale ? "en" : defaultLocale;
}

export function pickTranslation<T extends TranslationLike>(
  translations: T[],
  locale: string | null | undefined,
  fallbackLocale: Locale = defaultLocale
): T | undefined {
  const normalized = normalizeLocale(locale);
  return (
    translations.find((translation) => translation.locale === normalized) ??
    translations.find((translation) => translation.locale === fallbackLocale) ??
    translations[0]
  );
}

export function t(locale: string | null | undefined, key: DictionaryKey): string {
  const normalized = normalizeLocale(locale);
  return dictionaries[normalized][key] ?? dictionaries[defaultLocale][key];
}
