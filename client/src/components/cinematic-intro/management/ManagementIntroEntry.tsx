import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../../i18n/LanguageContext';
import { introLocale, rememberIntro, takeAutomaticIntro } from '../shared/session';
import type { openManagementIntro } from './managementIntro';

export function ManagementIntroEntry() {
  const { language } = useLanguage();
  const current = useRef(introLocale(language));
  current.current = introLocale(language);
  const [entry] = useState(() => new URL(window.location.href));

  useEffect(() => {
    let mounted = true, loading = false;
    let active: ReturnType<typeof openManagementIntro>;
    function open() {
      if (loading || active) return;
      loading = true;
      rememberIntro('management');
      void import('./managementIntro').then(({ openManagementIntro: show }) => {
        if (mounted) active = show(current.current, () => { active = undefined; });
      }).catch(() => { /* The authentication screen remains available. */ }).finally(() => { loading = false; });
    }
    const frame = requestAnimationFrame(() => { if (takeAutomaticIntro('management', entry)) open(); });
    window.addEventListener('maisonan:replay-intro', open);
    return () => {
      mounted = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('maisonan:replay-intro', open);
      active?.close();
    };
  }, [entry]);

  return null;
}
