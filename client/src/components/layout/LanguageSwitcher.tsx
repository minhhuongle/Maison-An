import { ChevronDown, Globe } from 'lucide-react';
import { isLanguage, Language, locales } from '../../i18n/locales';
import { translate } from '../../i18n/translations';

export function LanguageSwitcher({ language, onChange }: { language: Language; onChange: (language: Language) => void }) {
  const t = translate(language);
  return <label className="relative inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-maisonan-line bg-white/90 px-2.5 text-xs font-bold text-maisonan-navy hover:border-maisonan-gold/70 focus-within:ring-2 focus-within:ring-maisonan-gold/55">
    <Globe aria-hidden="true" size={16} className="shrink-0 text-[#936916]" />
    <span aria-hidden="true">{language.toUpperCase()}</span>
    <ChevronDown aria-hidden="true" size={13} className="shrink-0" />
    <select aria-label={t('Ngôn ngữ', 'Language')} value={language} onChange={(event) => {
      if (isLanguage(event.target.value)) onChange(event.target.value);
    }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
      {Object.entries(locales).map(([code, entry]) => <option key={code} lang={code} value={code}>
        {entry.flag} {entry.name} ({code.toUpperCase()})
      </option>)}
    </select>
  </label>;
}
