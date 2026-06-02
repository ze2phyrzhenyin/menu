import type { ReactNode } from "react";
import { LocaleHtmlLang } from "@/components/layout/LocaleHtmlLang";

export default function LocaleLayout({ children, params }: { children: ReactNode; params: { locale: string } }) {
  return (
    <>
      <LocaleHtmlLang locale={params.locale} />
      {children}
    </>
  );
}
