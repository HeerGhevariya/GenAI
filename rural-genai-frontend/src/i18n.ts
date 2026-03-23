import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import hi from "./locales/hi.json";
import gu from "./locales/gu.json";
import hinglish from "./locales/hinglish.json";

export const LANGUAGE_STORAGE_KEY = "gramin_language";

const savedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
const supportedLanguages = ["en", "hi", "gu", "hinglish"];
const initialLanguage =
  savedLanguage && supportedLanguages.includes(savedLanguage) ? savedLanguage : "en";

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      hi: { translation: hi },
      gu: { translation: gu },
      hinglish: { translation: hinglish }
    },
    lng: initialLanguage,
    fallbackLng: "en",
    load: "languageOnly",
    supportedLngs: supportedLanguages,
    interpolation: {
      escapeValue: false
    },
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ["localStorage"]
    },
    react: {
      useSuspense: false
    }
  })
  .catch(() => {
    // Ignore init errors and keep app functional with key fallbacks.
  });

export default i18n;
