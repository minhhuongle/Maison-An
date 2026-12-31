import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { landingCopy, type LandingLanguage } from './landingCopy';
import { tourCopy } from './tourCopy';

const storageKey = 'maisonan-landing-language';
const LandingContext = createContext({ language: 'vi' as LandingLanguage, setLanguage: (_next: LandingLanguage) => {} });

export function LandingLanguageProvider({ children }: { children: ReactNode }) {
  const [language, update] = useState<LandingLanguage>(() => {
    try { if (localStorage.getItem(storageKey) === 'en') return 'en'; } catch { /* Storage is optional. */ }
    return 'vi';
  });
  useEffect(() => {
    const copy = landingCopy[language];
    document.documentElement.lang = language;
    document.title = copy.seoTitle;
    document.querySelector('meta[name="description"]')?.setAttribute('content', copy.product);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', copy.seoTitle);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', copy.product);
    try { localStorage.setItem(storageKey, language); } catch { /* Language still applies to this tab. */ }
  }, [language]);
  return <LandingContext.Provider value={{ language, setLanguage: update }}>{children}</LandingContext.Provider>;
}

export function useLandingLanguage() {
  const value = useContext(LandingContext);
  const t = (key: string) => value.language === 'en' ? tourCopy[key] ?? key : key;
  return { ...value, copy: landingCopy[value.language], t };
}

export function LandingLanguageScope({ language, children }: { language: LandingLanguage; children: ReactNode }) {
  const { setLanguage } = useContext(LandingContext);
  return <LandingContext.Provider value={{ language, setLanguage }}>{children}</LandingContext.Provider>;
}
