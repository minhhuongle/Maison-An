import { introDialog, introLabels } from '../shared/dialog';
import { interpolate, reveal, scrollTimeline, segment } from '../shared/timeline';
import type { IntroLanguage } from '../shared/session';
import './hotel.css';

const hotelLogo = '<span class="wordmark">AURELIA<small>GRAND SAIGON</small></span>';
const copy = {
  vi: {
    label: 'Giới thiệu Aurelia Grand Saigon', invitation: 'Lời mời bước vào vẻ đẹp vượt thời gian',
    entrance: 'Lối vào đại sảnh', discover: 'Khám phá Aurelia', hotel: 'Chào mừng đến với Aurelia',
    landscape: 'Đông Dương giữa lòng Sài Gòn', floor: 'Sân thượng nhìn ra thành phố', scrollArea: 'Cuộn qua các cảnh của khách sạn',
    scenes: [
      ['Đại sảnh Đông Dương', 'Những vòm cửa, gỗ sẫm và ánh nắng chào đón quý khách từ lối vào.'],
      ['Phòng & Suite', 'Một khoảng nghỉ riêng tư giữa trung tâm Sài Gòn.'],
      ['Trà chiều', 'Thưởng trà và bánh trong nhịp chiều thong thả.'],
      ['Hồ bơi vô cực', 'Thả mình trong làn nước trên cao, nhìn ra đường chân trời Sài Gòn.'],
      ['Sky Bar sân thượng', 'Ngắm thành phố lên đèn bên một ly cocktail.'],
      ['Chăm sóc riêng cho từng vị khách', 'Một lời chào chân thành làm nên khởi đầu của kỳ lưu trú.'],
    ],
  },
  en: {
    label: 'Aurelia Grand Saigon introduction', invitation: 'An Invitation to Timeless Elegance.',
    entrance: 'The Grand Entrance', discover: 'Discover Aurelia', hotel: 'Welcome to Aurelia',
    landscape: 'Indochine elegance in the heart of Saigon', floor: 'Above the city', scrollArea: 'Scroll through the hotel scenes',
    scenes: [
      ['The Grand Lobby', 'Sunlit arches and rich walnut welcome you inside.'],
      ['Luxury Rooms & Suites', 'Find a private retreat in the heart of Saigon.'],
      ['Afternoon Tea', 'Take your time over fine teas and delicate pastries.'],
      ['Rooftop Infinity Pool', 'Take a dip above the Saigon skyline.'],
      ['Rooftop Sky Bar', 'A cocktail and a front-row view as the city lights come on.'],
      ['Personalized Hospitality', 'A warm welcome begins a stay that feels uniquely yours.'],
    ],
  },
} as const;

const fan = '<svg viewBox="0 0 170 96" fill="none" aria-hidden="true"><path pathLength="1" d="M2 93a83 83 0 0 1 166 0H2Zm13 0a70 70 0 0 1 140 0m-129 0a59 59 0 0 1 118 0m-103 0a44 44 0 0 1 88 0M85 93V10m0 83L43 21m42 72L14 50m71 43 42-72M85 93l71-43"/></svg>';
const shutter = '<span class="hotel-door-inlay"><i></i><i></i><i></i></span><svg viewBox="0 0 150 400" preserveAspectRatio="none" fill="none" aria-hidden="true">' +
  '<path d="M7 10h136v380H7z M14 18h122v364H14z M25 30h100v235H25z M25 282h100v86H25z M34 292h82v65H34z M33 257V75q42-72 84 0v182z M43 248V82q32-60 64 0v166z M75 43v205 M45 118h60m-60 33h60m-60 33h60m-60 33h60"/>' +
  '<path d="m57 107 18-18 18 18-18 18z m0 45 18-18 18 18-18 18z m0 45 18-18 18 18-18 18z M34 292l41 33 41-33 M34 357l41-32 41 32"/></svg><span class="hotel-door-handle"></span>';

const root = '/aurelia-saigon/intro/';
const exterior = {
  url: '/hospitality/aurelia-grand-entry-1120.webp',
  sources: '/hospitality/aurelia-grand-entry-640.webp 640w, /hospitality/aurelia-grand-entry-1120.webp 1120w, /hospitality/aurelia-grand-entry-1600.webp 1600w',
};
const hero = { url: '/aurelia-saigon/public/aurelia-saigon-hero.jpg' };
const local = (name: string) => ({ url: root + name + '-1440.webp',
  sources: root + name + '-768.webp 768w, ' + root + name + '-1440.webp 1440w' });
const shots = [
  { image: local('lobby'), at: .19, until: .355, origin: '50% 51%' },
  { image: { url: '/aurelia-saigon/public/executiveKing.webp' }, at: .354, until: .452, origin: '48% 58%' },
  { image: local('tea'), at: .452, until: .548, origin: '48% 55%' },
  { image: local('pool'), at: .548, until: .644, origin: '54% 57%' },
  { image: local('bar'), at: .644, until: .74, origin: '57% 53%' },
  { image: local('service'), at: .74, until: .845, origin: '48% 49%' },
  { image: hero, at: .845, until: 1.01, origin: '50% 68%' },
];

function photo(target: HTMLElement, definition: { url: string; sources?: string }, signal: AbortSignal, onError: () => void, urgent = false) {
  if (target.querySelector('img')) return;
  const image = document.createElement('img');
  image.alt = '';
  image.decoding = 'async';
  image.draggable = false;
  image.setAttribute('fetchpriority', urgent ? 'high' : 'low');
  image.addEventListener('error', onError, { signal, once: true });
  if (definition.sources) {
    image.sizes = '100vw';
    image.srcset = definition.sources;
  }
  image.src = definition.url;
  target.append(image);
}

export function openHotelIntro(locale: IntroLanguage, onClose: () => void) {
  const overlay = introDialog('hotel', copy[locale].label, locale, onClose);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  overlay.stage.innerHTML = '<div class="hotel-intro-scroll" data-intro-scroll tabindex="0"><div class="hotel-intro-track"><div class="hotel-film">' +
    '<div class="hotel-portal"><div class="hotel-exterior"></div><div class="hotel-seam"></div><div class="hotel-door-frame"><div class="hotel-door hotel-left">' +
      shutter + '</div><div class="hotel-door hotel-right">' + shutter + '</div></div></div>' +
    '<div class="hotel-invitation"><div class="hotel-etiquette"><span class="hotel-fan">' + fan + '</span>' + hotelLogo +
      '<p data-hotel-invitation></p></div></div>' +
    '<div class="hotel-film-gallery" aria-hidden="true">' + shots.map(() => '<figure class="hotel-film-photo"></figure>').join('') + '</div>' +
    '<div class="hotel-film-grade" aria-hidden="true"></div><div class="hotel-caption" aria-live="polite">' +
      '<span data-hotel-kicker></span><p data-hotel-title></p><small data-hotel-detail></small></div>' +
    '<div class="hotel-booking-transition">' + hotelLogo + '<p data-hotel-welcome></p></div></div></div></div>' +
    '<div class="hotel-intro-bottom"><div class="hotel-progress" aria-hidden="true"><i></i></div>' +
    '<button class="cinematic-explore" type="button" data-intro-explore></button></div>';
  const stage = overlay.stage.querySelector<HTMLElement>('.hotel-film')!;
  const port = overlay.stage.querySelector<HTMLElement>('.hotel-intro-scroll')!;
  const layers = Array.from(stage.querySelectorAll<HTMLElement>('.hotel-film-photo'));
  const indicator = overlay.stage.querySelector<HTMLButtonElement>('[data-intro-explore]')!;
  const play = document.createElement('button');
  play.type = 'button';
  play.dataset.introPlay = '';
  overlay.controls.prepend(play);
  play.hidden = reduced.matches;
  let playing = false, currentChapter = -1, progress = 0;
  let controller: ReturnType<typeof scrollTimeline> | undefined;
  function labels(language = overlay.language) {
    const words = copy[language], controls = introLabels[language];
    overlay.dialog.setAttribute('aria-label', words.label);
    port.setAttribute('aria-label', words.scrollArea);
    stage.querySelector('[data-hotel-invitation]')!.textContent = words.invitation;
    stage.querySelector('[data-hotel-welcome]')!.textContent = words.hotel;
    play.textContent = playing ? controls.pause : controls.play;
    play.setAttribute('aria-pressed', String(playing));
    indicator.textContent = progress >= .84 || reduced.matches ? controls.enter : controls.next + ' ↓';
    const scene = words.scenes[currentChapter];
    stage.querySelector('[data-hotel-kicker]')!.textContent = currentChapter < 0 ? words.entrance :
      currentChapter === 0 ? words.discover : currentChapter === 3 || currentChapter === 4 ? words.floor : 'Aurelia Grand Saigon';
    stage.querySelector('[data-hotel-title]')!.textContent = scene?.[0] ?? words.landscape;
    stage.querySelector('[data-hotel-detail]')!.textContent = scene?.[1] ?? '';
  }
  function draw(p: number) {
    overlay.dialog.dataset.introProgress = p.toFixed(3);
    const previous = progress;
    progress = p;
    const phase = p < .19 ? -1 : p < .35 ? 0 : p < .448 ? 1 : p < .544 ? 2 : p < .64 ? 3 : p < .736 ? 4 : p < .845 ? 5 : 6;
    if (currentChapter !== phase || (previous < .84) !== (p < .84)) {
      currentChapter = phase;
      overlay.dialog.dataset.introChapter = String(phase);
      labels();
    }
    const doors = reveal(p, .034, .265);
    const values = {
      '--door-angle': 99 * doors + 'deg',
      '--portal-zoom': interpolate(1, 1.45, reveal(p, .04, .36)),
      '--gallery-shift': interpolate(10, -20, reveal(p, .24, .79)) + 'px',
      '--seam': reveal(p, .037, .12) * (1 - reveal(p, .11, .19)),
      '--invitation': 1 - reveal(p, .046, .153),
      '--letter-rise': interpolate(0, -34, reveal(p, .04, .2)) + 'px',
      '--pattern': interpolate(0, 58, reveal(p, .025, .18)) + 'px',
      '--caption': reveal(p, .135, .235) * (1 - reveal(p, .818, .879)),
      '--welcome': reveal(p, .85, .93) * (1 - reveal(p, .945, 1)),
      '--site-reveal': 1 - reveal(p, .91, .998),
    };
    Object.entries(values).forEach(([key, value]) => stage.style.setProperty(key, String(value)));
    overlay.stage.style.setProperty('--film-progress', String(p));
    layers.forEach((layer, i) => {
      const shot = shots[i];
      if (!reduced.matches && p + (playing ? .22 : .11) >= shot.at) photo(layer, shot.image, overlay.signal, overlay.close);
      const travel = segment(p, shot.at - .033, shot.until + .072);
      const visible = i === 0 ? p >= .19 && p < .45 : p >= shot.at - .023 && p < (shots[i + 1]?.at ?? 1.2) + .095;
      layer.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) return;
      layer.style.setProperty('--crop', (100 - 100 * reveal(p, shot.at - .026, shot.at + .049)) + '%');
      layer.style.setProperty('--photo-scale', String(interpolate(1.095, 1.005, travel)));
      layer.style.setProperty('--photo-pan', interpolate(2.8, -1.9, travel) + '%');
      layer.style.setProperty('--photo-origin', shot.origin);
    });
  }

  overlay.localize(labels);
  if (reduced.matches) overlay.dialog.classList.add('hotel-still');
  overlay.dialog.querySelector('[data-intro-skip]')?.remove();
  indicator.remove();
  play.remove();
  if (!overlay.open()) return undefined;
  reduced.addEventListener('change', (event) => { if (event.matches) overlay.close(); }, { signal: overlay.signal });
  photo(stage.querySelector('.hotel-exterior')!, exterior, overlay.signal, overlay.close, true);
  draw(0);
  if (!reduced.matches) controller = scrollTimeline(port, 6400, draw, overlay.close, (value) => {
    playing = value;
    overlay.dialog.dataset.introPlaying = String(value);
    labels();
  }, overlay.signal);
  // Keep a bounded exit even when the tab loses focus or assets fail to decode.
  const timeout=window.setTimeout(overlay.close, reduced.matches ? 450 : 7200);
  overlay.signal.addEventListener('abort',()=>clearTimeout(timeout),{once:true});
  controller?.toggle();
  play.addEventListener('click', () => controller?.toggle(), { signal: overlay.signal });
  indicator.addEventListener('click', () => {
    if (reduced.matches || progress >= .84) { overlay.close(); return; }
    controller?.step(Math.min(.88, (Math.floor(progress * 8) + 1) / 8));
    port.focus({ preventScroll: true });
  }, { signal: overlay.signal });
  return overlay;
}
