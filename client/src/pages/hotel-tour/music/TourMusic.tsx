import {
  createContext, useContext, useLayoutEffect, useRef, useState,
  type ReactNode,
} from 'react'
import './TourMusic.css'

// Optional local asset. A checkout without the recording still builds.
const tracks = import.meta.glob<string>('./*.mp3', {eager:true, query:'?url', import:'default'})
const track = tracks['./Chieu_Dong_Khoi.mp3']

type Focus = 'speech' | 'silence' | null
type Status = 'off' | 'pending' | 'playing' | 'paused' | 'ducked' | 'error'
type Language = 'vi' | 'en'
const storageKey = 'maison-an.tour.volume.v1'
function initialVolume() {
  try {
    const v = localStorage.getItem(storageKey)
    if (v !== null && v.trim() && Number.isFinite(Number(v))) return Math.min(100, Math.max(0, Number(v)))
  } catch { /* Private browsing. */ }
  return 24
}

// One lazy player per mounted 3D tour. No timers tied to the simulation clock.
class MusicEngine {
  private media?: HTMLAudioElement
  private context?: AudioContext
  private gain?: GainNode
  private wanted = false
  private visible = false
  private leaving = false
  private volume = 24
  private version = 0
  private running = false
  private focus = new Map<symbol, Focus>()
  private report: (value: Status) => void
  constructor(report: (value: Status) => void) { this.report = report }

  private prepare() {
    if (this.media) return
    const a = new Audio()
    a.preload = 'none'
    a.loop = true
    a.onerror = () => { if (a === this.media && this.wanted) this.fail() }
    a.onplaying = () => {
      if (a !== this.media || !this.running) return
      this.report(this.duck() ? 'ducked' : 'playing')
    }
    this.media = a
    // GainNode also handles devices with read-only media.volume.
    if (window.AudioContext) {
      try {
        const ctx = new AudioContext()
        this.context = ctx
        const gain = ctx.createGain()
        gain.gain.value = 0
        gain.connect(ctx.destination)
        ctx.createMediaElementSource(a).connect(gain)
        this.gain = gain
      } catch {
        void this.context?.close().catch(() => {})
        this.context = undefined
      }
    }
    a.src = track
  }
  private release() {
    this.version++
    this.running = false
    const a = this.media
    this.media = undefined
    if (a) {
      a.onerror = a.onplaying = null
      a.pause()
      a.removeAttribute('src')
      a.load()
    }
    void this.context?.close().catch(() => {})
    this.gain = undefined
    this.context = undefined
  }
  private fail() {
    this.wanted = false
    this.release()
    this.report('error')
  }
  private has(value: Focus) { return Array.from(this.focus.values()).includes(value) }
  private duck() { return this.has('speech') }
  private level(v: number, immediate = false) {
    const g = this.gain?.gain
    if (g && this.context) {
      const time = this.context.currentTime
      g.cancelScheduledValues(time)
      if (immediate) g.setValueAtTime(v, time)
      else g.setTargetAtTime(v, time, this.duck() ? 0.035 : 0.13)
    } else if (this.media) this.media.volume = v
  }
  private sync() {
    const a = this.media
    if (!this.wanted || !a) return
    if (!this.visible || this.leaving || document.hidden || this.has('silence')) {
      ++this.version
      this.running = false
      this.level(0, true)
      a.pause()
      this.report('paused')
      return
    }
    const ducking = this.duck()
    this.level(this.volume / 100 * (ducking ? 0.15 : 1), this.volume === 0)
    if (this.running) {
      if (!a.paused && a.readyState >= 3) this.report(ducking ? 'ducked' : 'playing')
      return
    }
    const version = ++this.version
    this.running = true
    this.report('pending')
    try {
      const resume = this.context?.state === 'suspended' ? this.context.resume() : undefined
      void Promise.all([resume, a.play()]).catch(() => {
        if (version === this.version && this.wanted) this.fail()
      })
    } catch { this.fail() }
  }
  toggle = () => {
    if (this.wanted) {
      this.wanted = false
      this.release()
      this.report('off')
      return
    }
    this.wanted = true
    try { this.prepare(); this.sync() } catch { this.fail() }
  }
  setVolume(value: number) { this.volume = value; this.sync() }
  setVisible(value: boolean) { this.visible = value; this.sync() }
  setFocus(id: symbol, priority: Focus) {
    if (priority) this.focus.set(id, priority)
    else this.focus.delete(id)
    this.sync()
  }
  private change = () => this.sync()
  private hide = () => { this.leaving = true; this.sync() }
  private show = () => { this.leaving = false; this.sync() }
  mount() {
    document.addEventListener('visibilitychange', this.change)
    window.addEventListener('pagehide', this.hide)
    window.addEventListener('pageshow', this.show)
    return () => {
      document.removeEventListener('visibilitychange', this.change)
      window.removeEventListener('pagehide', this.hide)
      window.removeEventListener('pageshow', this.show)
      this.wanted = false
      this.focus.clear()
      this.release()
    }
  }
}

const Engine = createContext<MusicEngine | null>(null)
const Controls = createContext<{
  status: Status, volume: number, change: (value: number) => void,
  toggle: () => void, language: Language,
} | null>(null)

export function TourMusicProvider({ active, language = 'vi', children }: {
  active: boolean, language?: Language, children: ReactNode
}) {
  const [volume, setVolume] = useState(initialVolume)
  const [status, setStatus] = useState<Status>('off')
  const [engine] = useState(() => new MusicEngine(setStatus))
  useLayoutEffect(() => engine.mount(), [engine])
  useLayoutEffect(() => { engine.setVisible(active) }, [engine, active])
  useLayoutEffect(() => { engine.setVolume(volume) }, [engine, volume])
  function change(v: number) {
    setVolume(v)
    try { localStorage.setItem(storageKey, String(v)) } catch { /* Optional. */ }
  }
  return <Engine.Provider value={engine}>
    <Controls.Provider value={{ status, volume, change, toggle: engine.toggle, language }}>
      {children}
    </Controls.Provider>
  </Engine.Provider>
}

// Call unconditionally in each mounted voice owner. Use the actual playback state.
export function useTourMusicFocus({ mic = false, call = false, tts = false }: {
  mic?: boolean, call?: boolean, tts?: boolean
}) {
  const music = useContext(Engine)
  const key = useRef(Symbol('tour-audio'))
  const value = (mic || call) ? 'silence' : tts ? 'speech' : null
  useLayoutEffect(() => {
    const id = key.current
    return () => music?.setFocus(id, null)
  }, [music])
  useLayoutEffect(() => { music?.setFocus(key.current, value) }, [music, value])
}

const messages = {
  vi: {off:'Bật nhạc nền', pending:'Đang tải nhạc', playing:'Đang phát', paused:'Tạm dừng',
    ducked:'Đã hạ nhạc cho lời thoại', error:'Không phát được nhạc. Bấm để thử lại.', stop:'Tắt nhạc nền', volume:'Âm lượng nhạc nền'},
  en: {off:'Play background music', pending:'Loading music', playing:'Playing', paused:'Paused',
    ducked:'Music lowered for speech', error:'Music unavailable. Press to retry.', stop:'Stop background music', volume:'Music volume'},
}

export function TourMusicButton() {
  const control = useContext(Controls)
  if (!control || !track) return null
  const {status, language, toggle} = control
  const t = messages[language]
  const on = status !== 'off' && status !== 'error'
  const label = on ? t.stop : t[status]
  return <button type="button" className="ma-tour-music" onClick={toggle} aria-pressed={on}
    aria-label={label} title={on ? t[status] + ' · ' + label : label} data-music={status}>
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l11-2v13M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/>
      <ellipse cx="17" cy="16" rx="3" ry="2.5"/>
      {!on && <path d="M3 3l18 18"/>}
    </svg>
    <span className="ma-tour-music-status" aria-live="polite">{t[status]}</span>
  </button>
}

export function TourMusicVolume() {
  const control = useContext(Controls)
  if (!control || !track) return null
  const {volume, change, language} = control
  return <label className="ma-tour-volume">
    <span>{messages[language].volume} · {volume}%</span>
    <input type="range" min="0" max="100" step="1" value={volume}
      onChange={e => change(e.currentTarget.valueAsNumber)}
      onKeyDown={e => e.stopPropagation()} aria-label={messages[language].volume} />
  </label>
}
