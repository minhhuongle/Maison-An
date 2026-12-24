import { identity } from '../config/identity';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { terms } from '../config/terms';
import { defaultLanguage, Language, languageStorageKey, locales, readLanguage } from './locales';
import { termsTranslation, translate, translatedText } from './translations';

const LanguageContext = createContext({ language: defaultLanguage as Language, setLanguage: (_language: Language) => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, updateLanguage] = useState(readLanguage);
  const setLanguage = useCallback((next: Language) => {
    try { localStorage.setItem(languageStorageKey, next); } catch { /* Keep the current tab usable without storage. */ }
    updateLanguage(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = identity.product + ' · ' + translate(language)('Quản trị khách sạn và khu nghỉ dưỡng', 'Hospitality Management');
  }, [language]);

  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function term(code: string, language: Language) {
  const labels = terms[code];
  return termsTranslation(code, language) ?? (labels ? translate(language)(...labels) : code);
}

export function LocaleText({ vi, en }: { vi: string; en: string }) {
  return translate(useLanguage().language)(vi, en);
}

export function useLocale() {
  const { language } = useLanguage();
  return {
    language, locale: locales[language].locale, t: translate(language),
    text: (value: string) => translatedText(value, language),
    label: (code: string) => term(code, language),
  };
}
