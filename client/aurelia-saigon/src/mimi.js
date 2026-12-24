export const mimiPortrait = `<svg class="mimi-portrait" viewBox="0 0 116 118" aria-hidden="true">
  <defs><linearGradient id="mimi-coat" x2=".7" y2="1"><stop stop-color="#fff8e6"/><stop offset="1" stop-color="#e7cfab"/></linearGradient>
    <linearGradient id="mimi-bow" x2="1" y2="1"><stop stop-color="#f5d295"/><stop offset="1" stop-color="#b4884e"/></linearGradient></defs>
  <ellipse cx="58" cy="106" rx="30" ry="7" fill="#715c4a" opacity=".15"/>
  <path class="mimi-tail" d="M80 94C106 99 112 69 96 68C92 68 91 72 94 74C103 75 100 89 86 85" fill="none" stroke="#bf9874" stroke-width="8" stroke-linecap="round"/>
  <g class="mimi-body">
    <path d="M36 100C33 88 37 73 48 68H72C84 75 88 92 81 101C73 112 45 111 36 100Z" fill="url(#mimi-coat)" stroke="#7e6250" stroke-width="1.6"/>
    <ellipse cx="49" cy="102" rx="9" ry="5" fill="#fff3db" stroke="#9e7a5a" stroke-width="1.1"/>
    <ellipse cx="70" cy="102" rx="9" ry="5" fill="#fff3db" stroke="#9e7a5a" stroke-width="1.1"/>
    <g class="mimi-paw"><path d="M36 90C24 89 20 79 25 74C29 69 36 77 44 80" fill="#f4dfc1" stroke="#8e6e56" stroke-width="2" stroke-linecap="round"/>
      <path d="M31 77l-3-3m6 5-3-5" fill="none" stroke="#a78063" stroke-width="1.2" stroke-linecap="round"/></g>
    <g class="mimi-head">
      <path class="mimi-ear left" d="M34 42L29 16Q29 11 34 13L51 29" fill="#e6c8a4" stroke="#7e6250" stroke-width="1.7"/>
      <path class="mimi-ear right" d="M70 29L88 13Q93 11 92 16L87 43" fill="#e6c8a4" stroke="#7e6250" stroke-width="1.7"/>
      <path d="M33 20l13 11-10 8zm53 0L74 31l10 8z" fill="#d99884"/>
      <path d="M29 51C30 34 45 25 61 25C77 25 93 35 94 52C95 68 80 77 61 77C41 77 27 67 29 51Z" fill="url(#mimi-coat)" stroke="#7e6250" stroke-width="1.7"/>
      <path d="M52 28l3 8m6-9v7m8-6-3 8" stroke="#b88e6d" stroke-width="2" stroke-linecap="round" fill="none"/>
      <g class="mimi-eyes" fill="#fcfcf4" stroke="#695248" stroke-width=".9">
        <ellipse cx="47" cy="51" rx="8.4" ry="8.9"/><ellipse cx="75" cy="51" rx="8.4" ry="8.9"/>
        <g class="mimi-pupils" fill="#315f6c" stroke="none"><ellipse cx="48" cy="51" rx="4.5" ry="6.1"/><ellipse cx="74" cy="51" rx="4.5" ry="6.1"/>
          <circle cx="49" cy="48" r="1.5" fill="#fff"/><circle cx="75" cy="48" r="1.5" fill="#fff"/></g>
      </g>
      <ellipse cx="37" cy="59" rx="4" ry="2.4" fill="#e2a38d"/><ellipse cx="85" cy="59" rx="4" ry="2.4" fill="#e2a38d"/>
      <path d="M57 59Q61 57 65 59L61 63Z" fill="#a45c56"/>
      <path d="M61 62v3q-5 5-8 1m8-1q5 5 8 1M34 59l-11-3m11 7-12 1m65-5 11-3m-11 7 12 1" stroke="#7e6250" stroke-width="1.2" stroke-linecap="round" fill="none"/>
    </g>
    <path d="M58 82l-12-6q-4 10 1 16l12-6 12 6q5-6 1-16l-12 6Z" fill="url(#mimi-bow)" stroke="#795431" stroke-width="1.3"/>
    <rect x="56" y="79" width="7" height="9" rx="2" fill="#eac286" stroke="#795431" stroke-width="1.1"/>
  </g>
</svg>`;

export function trackMimi(root) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let frame = 0;
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    if (frame) return;
    const { clientX, clientY } = event;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      const button = root.querySelector('.mimi-fab');
      if (!button) return;
      const geometry = button.getBoundingClientRect();
      const dx = clientX - geometry.left - geometry.width / 2, dy = clientY - geometry.top - geometry.height / 2;
      const distance = Math.hypot(dx, dy);
      const clamped = Math.max(65, distance);
      button.style.setProperty('--mimi-x', (3.9 * dx / clamped).toFixed(2) + 'px');
      button.style.setProperty('--mimi-y', (3.5 * dy / clamped).toFixed(2) + 'px');
      button.style.setProperty('--mimi-angle', (8 * dx / clamped).toFixed(2) + 'deg');
      button.classList.toggle('mimi-near', distance < 135);
    });
  }, { passive: true });
}

