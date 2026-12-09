import { getLocales } from "expo-localization";
import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";

import { FALLBACK_LANGUAGE, LANGUAGES, resolveLanguage } from "./language";
import ca from "./locales/ca.json";
import en from "./locales/en.json";
import es from "./locales/es.json";

export const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources: {
    ca: { translation: ca },
    en: { translation: en },
    es: { translation: es },
  },
  supportedLngs: LANGUAGES,
  lng: resolveLanguage(undefined, getLocales()),
  fallbackLng: FALLBACK_LANGUAGE,
  initAsync: false,
  interpolation: { escapeValue: false },
});

export type TranslationKey = keyof typeof en;
export const tr = i18n.t.bind(i18n);
export const translateEnglish = i18n.getFixedT("en");

declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}
