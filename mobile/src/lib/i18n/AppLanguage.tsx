import { useLocales } from "expo-localization";
import { type ReactNode, useEffect } from "react";
import { I18nextProvider } from "react-i18next";

import { i18n } from "./i18n";
import { resolveLanguage } from "./language";

export function AppLanguage({
  preference,
  children,
}: Readonly<{ preference: unknown; children: ReactNode }>) {
  const language = resolveLanguage(preference, useLocales());

  useEffect(() => {
    void i18n.changeLanguage(language);
  }, [language]);

  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}
