import { identity } from '../../../config/identity';
import { introDialog } from '../shared/dialog';
import { interpolate, playTimeline, reveal } from '../shared/timeline';
import type { IntroLanguage } from '../shared/session';
import './management.css';

const crown = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M11.56 3.27a.5.5 0 0 1 .88 0l2.95 5.58a1 1 0 0 0 1.48.34l3.27-2.35a.5.5 0 0 1 .77.52l-2.03 9.58a1 1 0 0 1-.98.79H6.1a1 1 0 0 1-.98-.79L3.09 7.36a.5.5 0 0 1 .77-.52l3.27 2.35a1 1 0 0 0 1.48-.34z M5 21h14"/></svg>';
const architecture = '<svg class="management-blueprint" viewBox="0 0 960 480" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1">' +
  '<path pathLength="1" d="M49 385H911M95 332h770M95 275h770M95 218h770M95 161h770M142 117H818 M130 400V129L480 44l350 85v271 M134 158l346-83 346 83 M174 384V170H328v214 M632 384V170h154v214 M346 383v-75a134 134 0 1 1 268 0v75 M385 382v-74a95 95 0 0 1 190 0v74 M419 384v-76a61 61 0 0 1 122 0v76 M480 44v93 M154 332V205 M806 332V205"/>' +
  '<path opacity=".36" d="M79 125v272M878 125v272M110 95h740M110 419h740 M250 135v250M710 135v250 M134 275l194-114 M632 161l194 114 M240 161v56m38-56v56m405-56v56m38-56v56"/>' +
  '<path pathLength="1" class="management-blueprint-detail" d="M230 385V260a29 29 0 0 1 58 0v125 M672 385V260a29 29 0 0 1 58 0v125 M280 118l200-47 200 47 M304 142h352 M46 29h39m-20-19v38 M875 29h39m-20-19v38 M46 451h39m-20-19v38 M875 451h39m-20-19v38"/></g></svg>';
const moduleGlyphs = [
  'M6 3v4m12-4v4M4 10h16M5 6h14a1 1 0 0 1 1 1v12H4V7a1 1 0 0 1 1-1m3 8h2m4 0h2',
  'M3 18h18M4 16h16l-2-5h-5l-3 3H5l-1 2Zm9-9a1 1 0 0 1 1 1v3m-4-3h4',
  'M4 18h16M6 17v-5h12v5m-11-5V7h10v5m-8-2h2m2 0h2',
  'M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 6a7 7 0 0 1 14 0',
  'M10 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 8a5 5 0 0 1 10 0m1-12a2 2 0 0 1 0 4m1 5a3 3 0 0 1 3 3',
  'M5 6h14v12H5zM8 10h3m-3 4h5m2-4h1m-1 4h1',
  'M4 17h16m-14-2a6 6 0 0 1 12 0m-6-8V5',
  'M6 4h12v16l-3-2-3 2-3-2-3 2Zm3 5h6m-6 4h6',
  'M4 19h16M8 16v-3m4 3v-6m4 6V6',
];
const agentNames = ['Assistant', 'Forecast', 'Analytics', 'Recommendation', 'Automation', 'Guest Intelligence', 'Risk Detection', 'Operations'];

const copy = {
  vi: { label: 'Giới thiệu nền tảng Aurelia Grand Saigon', tagline: 'Quản trị Khách sạn & Resort thông minh',
    connected: 'Các phân hệ kết nối',
    intelligence: 'Điều phối tác nhân thông minh', access: 'Mở không gian quản trị', entry: 'Vào hệ thống',
    modules: ['Đặt phòng', 'Lễ tân', 'Buồng phòng', 'CRM', 'Nhân sự', 'Tính lương', 'Dịch vụ', 'Hóa đơn', 'Phân tích'],
    agents: ['Trợ lý', 'Dự báo', 'Phân tích', 'Đề xuất', 'Tự động hóa', 'Thông tin khách', 'Phát hiện rủi ro', 'Vận hành'] },
  en: { label: 'Aurelia Grand Saigon platform introduction', tagline: 'Intelligent Hospitality Management',
    connected: 'Connected management',
    intelligence: 'Multi-Agent Intelligence', access: 'Opening the workspace', entry: 'Enter the platform',
    modules: ['Reservations', 'Front Desk', 'Housekeeping', 'CRM', 'Human Resources', 'Payroll', 'Hotel Services', 'Billing', 'Analytics'],
    agents: agentNames },
} as const;

const glyph = (path: string) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="' + path + '"/></svg>';

export function openManagementIntro(locale: IntroLanguage, onClose: () => void) {
  const overlay = introDialog('management', copy[locale].label, locale, onClose);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  overlay.stage.innerHTML = '<div class="management-scene"><div class="management-halo" aria-hidden="true"></div>' + architecture +
    '<svg class="management-outline" aria-hidden="true" viewBox="0 0 1000 560" preserveAspectRatio="none" fill="none"><path pathLength="1" d="M499 17H24v526h475 M501 17h475v526H501 M20 280h60m840 0h60 M500 10v64m0 412v64"/></svg>' +
    '<div class="management-identity"><div class="management-emblem">' + crown + '</div><div class="management-wordmark">' + identity.product + '</div><p data-management-tagline></p></div>' +
    '<div class="management-network"><p class="management-chapter" data-management-modules></p>' +
      '<svg viewBox="0 0 720 240" class="management-connections" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M120 41h480M120 120h480M120 199h480M120 41v158m240-158v158m240-158v158"/></svg>' +
      '<div class="management-modules">' + moduleGlyphs.map(path => '<div>' + glyph(path) + '<span></span></div>').join('') + '</div></div>' +
    '<div class="management-agents"><p class="management-chapter" data-management-intelligence></p><div class="management-agent-map">' +
      '<svg class="management-links" viewBox="0 0 720 220" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M360 110 C258 110 263 25 93 25 M360 110 C263 110 263 78 93 78 M360 110 C263 110 263 139 93 139 M360 110 C258 110 263 193 93 193 M360 110 C462 110 457 25 627 25 M360 110 C457 110 457 78 627 78 M360 110 C457 110 457 139 627 139 M360 110 C462 110 457 193 627 193"/></svg>' +
      '<div class="management-agent-group">' + agentNames.slice(0,4).map((_,i)=>'<div><b>H'+i+'</b><span></span></div>').join('') + '</div>' +
      '<div class="management-core">Lumi</div><div class="management-agent-group">' +
      agentNames.slice(4).map((_,i)=>'<div><b>H'+(i+4)+'</b><span></span></div>').join('') +
    '</div></div></div><p class="management-access" data-management-access></p></div>';
  const scene = overlay.stage.querySelector<HTMLElement>('.management-scene')!;
  const modules = Array.from(scene.querySelectorAll<HTMLElement>('.management-modules div'));
  const agentLabels = scene.querySelectorAll('.management-agent-group span');
  const fields = ['tagline', 'modules', 'intelligence', 'access'].map(key => scene.querySelector('[data-management-' + key + ']')!);
  const entry = document.createElement('button');
  entry.type = 'button';
  entry.dataset.introEnter = '';
  entry.hidden = !reduce.matches;
  overlay.controls.append(entry);
  entry.addEventListener('click', overlay.close, { signal: overlay.signal });
  overlay.localize((language) => {
    const words = copy[language];
    overlay.dialog.setAttribute('aria-label', words.label);
    entry.textContent = words.entry;
    const values = [words.tagline, words.connected, words.intelligence, words.access];
    fields.forEach((field, i) => { field.textContent = values[i]; });
    modules.forEach((module, i) => { module.querySelector('span')!.textContent = words.modules[i]; });
    agentLabels.forEach((label, i) => { label.textContent = words.agents[i]; });
  });

  let chapter = -1;
  const draw = (p: number) => {
    overlay.dialog.dataset.introProgress = p.toFixed(3);
    const next = p < .21 ? 0 : p < .42 ? 1 : p < .64 ? 2 : p < .86 ? 3 : 4;
    if (chapter !== next) {
      scene.dataset.chapter = String(chapter = next);
      scene.querySelector('.management-network')?.setAttribute('aria-hidden', String(next !== 2));
      scene.querySelector('.management-agents')?.setAttribute('aria-hidden', String(next !== 3));
    }
    const formation = reveal(p, 0, .28), composition = reveal(p, .26, .43), handoff = reveal(p, .88, 1);
    const styles = {
      '--line': 1 - formation,
      '--building': reveal(p, .14, .38) * (1 - reveal(p, .44, .64) * .68),
      '--building-rise': interpolate(7, -6, reveal(p, .12, .75)) + '%',
      '--building-line': 1 - reveal(p, .15, .48),
      '--wordmark': reveal(p, .02, .16),
      '--word-y': interpolate(0, -91, composition) + '%',
      '--word-scale': interpolate(1.03, .61, composition) * (1 - handoff * .12),
      '--network': reveal(p, .34, .48) * (1 - reveal(p, .55, .66)),
      '--nodes': reveal(p, .57, .68) * (1 - reveal(p, .79, .89)),
      '--signal': 1 - reveal(p, .59, .79),
      '--access': reveal(p, .81, .91) * (1 - handoff),
      '--film': 1 - handoff,
    };
    Object.entries(styles).forEach(([key, value]) => scene.style.setProperty(key, String(value)));
    modules.forEach((module, i) => module.style.setProperty('--appear', String(reveal(p, .36 + i * .011, .47 + i * .011))));
  };
  const timer = playTimeline(2800, draw, overlay.close);
  if (!overlay.open()) return undefined;
  overlay.signal.addEventListener('abort', timer.pause, { once: true });
  reduce.addEventListener('change', (event) => {
    if (event.matches) { timer.pause(); draw(.16); entry.hidden = false; }
  }, { signal: overlay.signal });
  if (reduce.matches) draw(.16);
  else { draw(0); timer.play(); }
  return overlay;
}
