export const clamp = (value: number) => Math.max(0, Math.min(1, value));
export const segment = (value: number, start: number, end: number) => clamp((value - start) / (end - start));
export const ease = (t: number) => t * t * (3 - 2 * t);
export const reveal = (p: number, start: number, end: number) => ease(segment(p, start, end));
export const interpolate = (from: number, to: number, part: number) => from + (to - from) * part;

export function playTimeline(duration: number, onFrame: (progress: number) => void, onEnd: () => void,
    onPlaying: (playing: boolean) => void = () => {}) {
  let frame = 0, started = 0, offset = 0;
  const pause = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    onPlaying(false);
  };
  const tick = (now: number) => {
    const value = clamp(offset + (now - started) / duration);
    onFrame(value);
    if (value >= 1) { frame = 0; onPlaying(false); onEnd(); }
    else if (frame) frame = requestAnimationFrame(tick);
  };
  const play = (from = 0) => {
    if (frame) return;
    offset = clamp(from);
    started = performance.now();
    frame = requestAnimationFrame(tick);
    onPlaying(true);
  };
  return { play, pause, get playing() { return frame !== 0; } };
}

export function scrollTimeline(port: HTMLElement, duration: number, draw: (p: number) => void,
    finish: () => void, onPlaying: (playing: boolean) => void, signal: AbortSignal) {
  let frame = 0, distance = 1;
  let progress = 0;
  const paint = (p: number) => { progress = p; draw(p); };
  const playback = playTimeline(duration, (p) => {
    port.scrollTop = p * distance;
    paint(p);
  }, finish, onPlaying);
  const read = () => {
    frame = 0;
    if (playback.playing) return;
    const value = clamp(port.scrollTop / distance);
    paint(value);
    if (value >= .997 && port.scrollTop > 0) finish();
  };
  const schedule = () => { if (!frame && !playback.playing) frame = requestAnimationFrame(read); };
  const interrupt = () => { if (playback.playing) { playback.pause(); schedule(); } };
  const measure = () => { distance = Math.max(1, port.scrollHeight - port.clientHeight); schedule(); };
  const observer = new ResizeObserver(measure);
  observer.observe(port);
  measure();
  port.addEventListener('scroll', schedule, { passive: true, signal });
  for (const event of ['pointerdown', 'wheel', 'touchstart']) {
    port.addEventListener(event, interrupt, { passive: true, signal });
  }
  port.addEventListener('keydown', (event) => {
    const keys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '];
    if (!keys.includes(event.key) || event.target !== port) return;
    interrupt();
    if (event.key === ' ' || event.key.startsWith('Arrow')) {
      event.preventDefault();
      const direction = event.key === 'ArrowUp' || event.shiftKey ? -1 : 1;
      port.scrollTop += port.clientHeight * direction * (event.key === ' ' ? .83 : .22);
    }
  }, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); }, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    playback.pause();
    if (frame) cancelAnimationFrame(frame);
  }, { once: true });
  return {
    interrupt,
    step(next: number) {
      interrupt();
      port.scrollTop = next * distance;
      schedule();
    },
    toggle() { if (playback.playing) interrupt(); else playback.play(progress); },
  };
}
