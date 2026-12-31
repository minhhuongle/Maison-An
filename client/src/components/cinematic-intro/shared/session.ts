export type IntroSite = 'management' | 'hotel';
export type IntroLanguage = 'vi' | 'en';

const keys: Record<IntroSite, string> = {
  management: 'maisonan_management_intro_seen_v1',
  hotel: 'aurelia_hotel_intro_seen_v1',
};
const entryPaths: Record<IntroSite, string> = { management: '/maisonan', hotel: '/aurelia-saigon' };
const seen = new Set<IntroSite>();

export const replayManagementIntro = () => window.dispatchEvent(new Event('maisonan:replay-intro'));

export function rememberIntro(site: IntroSite) {
  seen.add(site);
  try { sessionStorage.setItem(keys[site], '1'); } catch { /* Use memory when storage is unavailable. */ }
}

export function takeAutomaticIntro(site: IntroSite, location: Pick<Location, 'pathname' | 'search' | 'hash'> = window.location) {
  if (location.pathname.replace(/\/$/, '') !== entryPaths[site] ||
      location.search || location.hash || seen.has(site)) return false;
  try { if (sessionStorage.getItem(keys[site]) === '1') return false; } catch { /* Use memory. */ }
  rememberIntro(site);
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function introLocale(value: string): IntroLanguage {
  return value === 'vi' ? 'vi' : 'en';
}

export function replayIntroLabel(value: string) {
  return introLocale(value) === 'vi' ? 'Xem lại đoạn mở đầu' : 'Replay introduction';
}
