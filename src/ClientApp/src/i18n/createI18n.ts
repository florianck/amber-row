import { type ResourceLanguage, createInstance, type i18n } from "i18next";
import { initReactI18next } from "react-i18next";

export async function createI18n(resources: ResourceLanguage): Promise<i18n> {
  const instance = createInstance().use(initReactI18next);
  await instance.init({
    lng: "de",
    fallbackLng: "de",
    resources: { de: resources },
    ns: Object.keys(resources),
    interpolation: { escapeValue: false },
    initAsync: false,
    react: { useSuspense: false },
  });
  return instance;
}
