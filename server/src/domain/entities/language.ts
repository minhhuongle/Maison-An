export const languages = ['vi', 'en', 'fr', 'ja', 'ko', 'zh'] as const;
export type Language = typeof languages[number];

export function isLanguage(value: unknown): value is Language {
  return languages.some((language) => language === value);
}

export const localeFor: Record<Language, string> = {
  vi: 'vi-VN', en: 'en-GB', fr: 'fr-FR', ja: 'ja-JP', ko: 'ko-KR', zh: 'zh-CN',
};
