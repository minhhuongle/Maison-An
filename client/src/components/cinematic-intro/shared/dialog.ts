import './shared.css';
import type { IntroLanguage, IntroSite } from './session';

export const introLabels = {
  vi: { skip: 'Bỏ qua', locale: 'Ngôn ngữ đoạn mở đầu', next: 'Cuộn để khám phá', play: 'Tự phát', pause: 'Tạm dừng', enter: 'Vào website' },
  en: { skip: 'Skip intro', locale: 'Introduction language', next: 'Scroll to discover', play: 'Play film', pause: 'Pause film', enter: 'Enter the website' },
} as const;

export function introDialog(site: IntroSite, name: string, language: IntroLanguage, onClose: () => void) {
  const dialog = document.createElement('dialog');
  const abort = new AbortController(), { signal } = abort;
  const previous = document.activeElement;
  dialog.className = 'cinematic-intro cinematic-' + site;
  dialog.dataset.cinematicIntro = site;
  dialog.setAttribute('aria-label', name);
  dialog.innerHTML = '<div class="cinematic-stage-root"></div><div class="cinematic-controls"><div class="cinematic-language">' +
    '<button type="button" data-intro-language="vi" lang="vi" aria-label="Tiếng Việt">VI</button>' +
    '<button type="button" data-intro-language="en" lang="en" aria-label="English">EN</button></div>' +
    '<button type="button" class="cinematic-skip" data-intro-skip autofocus></button></div>';
  const skip = dialog.querySelector<HTMLButtonElement>('[data-intro-skip]')!;
  const stage = dialog.querySelector<HTMLDivElement>('.cinematic-stage-root')!;
  const controls = dialog.querySelector<HTMLDivElement>('.cinematic-controls')!;
  const languageControls = dialog.querySelector<HTMLDivElement>('.cinematic-language')!;
  languageControls.setAttribute('role', 'group');
  let current = language;
  let translate: (value: IntroLanguage) => void = () => {};
  let closed = false;
  function setLocale(value: IntroLanguage) {
    current = value;
    dialog.lang = value;
    const labels = introLabels[value];
    skip.textContent = labels.skip;
    languageControls.setAttribute('aria-label', labels.locale);
    languageControls.querySelectorAll<HTMLButtonElement>('button').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.introLanguage === value));
    });
    translate(value);
  }
  function close() {
    if (closed) return;
    closed = true;
    abort.abort();
    dialog.close();
    dialog.remove();
    if (previous instanceof HTMLElement && previous.isConnected && previous !== document.body) previous.focus({ preventScroll: true });
    onClose();
  }
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); }, { signal });
  skip.addEventListener('click', close, { signal });
  languageControls.addEventListener('click', (event) => {
    const key = (event.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset.introLanguage;
    if (key === 'vi' || key === 'en') setLocale(key);
  }, { signal });
  setLocale(language);
  return {
    dialog, stage, controls, signal, close, setLocale,
    get language() { return current; },
    localize(handler: (locale: IntroLanguage) => void) { translate = handler; translate(current); },
    open() {
      if (!('showModal' in dialog)) return false;
      document.body.append(dialog);
      try { dialog.showModal(); return true; }
      catch { close(); return false; }
    },
  };
}
