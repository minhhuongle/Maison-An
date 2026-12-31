export const locales = {
  vi: { name: 'Tiếng Việt', flag: '🇻🇳', locale: 'vi-VN' },
  en: { name: 'English', flag: '🇬🇧', locale: 'en-GB' },
  fr: { name: 'Français', flag: '🇫🇷', locale: 'fr-FR' },
  ja: { name: '日本語', flag: '🇯🇵', locale: 'ja-JP' },
  ko: { name: '한국어', flag: '🇰🇷', locale: 'ko-KR' },
  zh: { name: '中文', flag: '🇨🇳', locale: 'zh-CN' },
} as const;

export type Language = keyof typeof locales;
export const defaultLanguage: Language = 'vi';
export const languageStorageKey = 'maisonan-language';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(locales, value);
}

export function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(languageStorageKey);
    return isLanguage(saved) ? saved : defaultLanguage;
  } catch {
    return defaultLanguage;
  }
}
