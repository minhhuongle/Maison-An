import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import { Aperture, Building2, ConciergeBell, Layers, CircleHelp, Gamepad2, MapPin, Maximize2, Minimize2, Moon, RotateCcw, Settings2, Sun, Sunset, Volume2, VolumeX } from 'lucide-react';
import { controlKeys, currentStation, Journey, spots, type CameraMode } from './journey';

import { level, physicalFloor, type Floor } from './building';
import { staffDestinations } from './executiveLayout';
import {NavigationMap} from './NavigationMap';

import './staffJourney.css';
import { stations } from './operationsLayout';
import { lighting, poster, type Lighting, type Quality } from './showcaseState';
import { useLandingLanguage } from '../../i18n/LandingLanguageContext';
import './showcase.css';
import {TourMusicProvider,TourMusicButton,TourMusicVolume} from './music/TourMusic';
import type {FlightView} from './Flight';
const flightViews: [FlightView,string,string][]=[
  ['hotel','Toàn cảnh','Hotel'],['car','Theo xe','Follow car'],['drive','Sân đón','Forecourt'],
  ['street','Mặt phố','Street'],['rear','Cổng sau','Rear entrance'],['district','Khu phố','Neighbourhood'],
  ['roof','Mái','Roof'],['terrace','Sân thượng','Terrace']
];

const GuestDesk = lazy(() => import('./commerce/GuestDesk'));
const ShowcaseScene = lazy(() => import('./ShowcaseScene'));
const Management = lazy(() => import('./management/Management'));
const SimulationPanel = lazy(() => import('./management/simulation/SimulationPanel'));
const ExecutiveWorkspace = lazy(() => import('./management/simulation/ExecutiveWorkspace'));

class RendererBoundary extends Component<{ children: ReactNode; failed: () => void }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidCatch() { this.props.failed(); }
  render() { return this.state.error ? null : this.props.children; }
}
const lights = Object.keys(lighting) as Lighting[];
import {useUnlockVoice} from './commerce/guestSpeech';
const views: [CameraMode, string][] = [['overview','Toàn cảnh'], ['exterior','Đường phố'], ['cutaway','Mặt cắt'],
  ['rooftop','Sân thượng'], ['floor','Tầng hiện tại'], ['follow','Theo chân khách'], ['pov','Góc nhìn của khách']];

export default function HotelExperience() {
  useUnlockVoice();
  const previousView=useRef<CameraMode>('pov');
  const { t,language } = useLandingLanguage();
  const [flight,fly]=useState<FlightView>();
  const [entryFloor,requestFloor]=useState<Floor|0>();
  const [layers,layersTo]=useState({vehicles:true,people:true,shadows:true});
  const [stats,showStats]=useState(false);
  const output=useRef<HTMLOutputElement>(null);
  const [world] = useState(() => new Journey()), state = useSyncExternalStore(world.subscribe, world.get);
  const [preset, setPreset] = useState<Lighting>('night'), [quality, setQuality] = useState<Quality>('auto');
  const [ready, setReady] = useState(false), [visible, setVisible] = useState(false), [retry, setRetry] = useState(0);
  const [graphics, setGraphics] = useState<'pending' | 'ready' | 'unavailable'>('pending');
  const [failure, setFailure] = useState(false), [lost, setLost] = useState(false);
  const [full, setFull] = useState(false), [expanded, setExpanded] = useState(false), [sound, setSound] = useState(false);
  const [folded,fold]=useState(false);
  const [menu, setMenu] = useState<'flight' | 'camera' | 'graphics' | 'help' | 'objects' | 'lights' | 'modes' | 'plan' | null>(null);

  const [simulation, setSimulation] = useState<typeof import('./operationsScenarios')>();
  const [hint, setHint] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [managementRun, setManagementRun] = useState(0);
  const [executiveVersion,setExecutiveVersion]=useState<'free'|'simulation'|'legacy'>('free');
  const frame = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
  const onFailure = useCallback(() => setFailure(true), []);
  const active = (visible || expanded || full) && !lost;
  const offline = failure || lost || graphics === 'unavailable';
  useEffect(() => () => world.dispose(), [world]);

  useEffect(() => {
    const target = stage.current;
    if (!target) return;
    const direct = window.location.hash === '#trai-nghiem-3d' ||
      /\/lobby-3d\/?$/.test(window.location.pathname);
    const scroll = direct ? requestAnimationFrame(() => { target.closest('section')?.scrollIntoView({ block: 'start', behavior: 'instant' }); setReady(true); }) : undefined;
    if (!('IntersectionObserver' in window)) { setVisible(true); setReady(true); return; }
    const load = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setReady(true); load.disconnect(); } }, { rootMargin: '180px' });
    const watch = new IntersectionObserver(([entry]) => { setVisible(entry.isIntersecting); if (!entry.isIntersecting) world.keys.clear(); });
    load.observe(target); watch.observe(target);
    return () => { load.disconnect(); watch.disconnect(); if (scroll !== undefined) cancelAnimationFrame(scroll); };
  }, [world]);

  useEffect(() => {
    if (!ready) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    try {
      const context = canvas.getContext('webgl2');
      context?.getExtension('WEBGL_lose_context')?.loseContext();
      setGraphics(context ? 'ready' : 'unavailable');
    } catch { setGraphics('unavailable'); }
  }, [ready, retry]);

  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === frame.current);
    const clear = () => { world.keys.clear(); setEngaged(false); };
    document.addEventListener('fullscreenchange', change); window.addEventListener('blur', clear);
    return () => { document.removeEventListener('fullscreenchange', change); window.removeEventListener('blur', clear); };
  }, [world]);

  useEffect(() => {
    if (!expanded) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const close = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') setExpanded(false); };
    window.addEventListener('keydown', close);
    return () => { document.body.style.overflow = old; window.removeEventListener('keydown', close); };
  }, [expanded]);

  useEffect(() => {
    if (state.stage !== 'arrival'||state.returnStage) { setHint(false); return; }
    setHint(true); setEngaged(true); frame.current?.querySelector('canvas')?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => setHint(false), 5100);
    return () => clearTimeout(timer);
  }, [state.stage,state.returnStage]);

  async function fullscreen() {
    if (document.fullscreenElement === frame.current) { await document.exitFullscreen(); return; }
    if (expanded) { setExpanded(false); return; }
    try { if (frame.current?.requestFullscreen) { await frame.current.requestFullscreen(); return; } } catch { /* Use the in-page view. */ }
    setExpanded(true);
  }
  function reset() {
    requestFloor(undefined);
    fly(undefined);world.reset(); setMenu(null); setHint(false); setPreset('night'); setEngaged(false);
    if (offline) reconnect();
  }
  async function beginMode(mode: 'guest'|'management'|'legacy'|'training',floor?:Floor|0,follow=false) {
    requestFloor(floor);
    fly(undefined);setMenu(null);
    if (mode === 'guest') { world.reset(); world.interact('entry'); }
    else if (mode === 'management'||mode==='legacy'||mode==='training') {
      setExecutiveVersion(mode==='legacy'?'legacy':mode==='training'?'simulation':'free');setManagementRun(run=>run+1);setPreset('morning');world.startManagement();
    }

    if(follow)world.view('follow');
    focusCanvas();
  }
  function reconnect() {
    setGraphics('pending'); setFailure(false); setLost(false); setRetry((version) => version + 1);
  }
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if(state.observation||event.nativeEvent.isComposing||event.keyCode===229||event.target instanceof HTMLElement&&(event.target.closest('input,textarea,select')||event.target.isContentEditable))return;
    const key = event.key.toLowerCase();
    if(flight){
      if(key==='escape'){fly(undefined);setMenu(null);}
      return;
    }
    if(state.stage==='cabin'&&state.staffPhase!=='IDLE'&&!event.repeat&&/^[1-6r]$/.test(key)){
      event.preventDefault();world.chooseStaffFloor(key==='r'?6:Number(key));return;
    }
    if (key === 'escape') {
      if (menu) setMenu(null);
      else if (state.cinematicShot!==undefined) { world.present(); focusCanvas(); }
      else if (state.staffDenied) world.dismissStaffMessage();
      else if (state.surface) { world.setManagementSurface(); focusCanvas(); }
      else if (state.panel) world.dismissPanel();
      else if (state.interaction) world.endActivity();
      else { world.cancelWalk(); world.keys.clear(); setEngaged(false); }
      return;
    }
    if (state.management && state.surface === 'phone' && ['f','p'].includes(key) && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey &&
        !(event.target instanceof HTMLElement && (event.target.closest('input, textarea, select') || event.target.isContentEditable))) {
      event.preventDefault();
      world.setManagementSurface();
      focusCanvas();
      return;
    }
    if (state.surface || !(event.target instanceof HTMLCanvasElement) || event.ctrlKey || event.altKey || event.metaKey) return;
    if(state.cinematicShot!==undefined) return;
    if (state.management && !event.repeat && ['f','p','tab','m'].includes(key)) {
      event.preventDefault();
      if(key==='m'){setMenu(menu==='plan'?null:'plan');return;}
      world.setManagementSurface(key==='tab'?'objectives':'phone');
      return;
    }
    if (key === 'e' && !event.repeat) { event.preventDefault(); world.useNearest(); return; }
    if (key === 'v' && !event.repeat) { event.preventDefault(); world.toggleCamera(); return; }
    if (key === 'r' && !event.repeat) { event.preventDefault(); world.resetCamera(); return; }
    if (state.stage !== 'architecture' && controlKeys.includes(key)) {
      event.preventDefault();
      if (!['follow','pov','closeup'].includes(state.camera)) world.returnToGuest();
      if(world.trip)world.stopTrip();
      world.keys.add(key);
    }
  }
  const focusCanvas = () => { setEngaged(true); frame.current?.querySelector('canvas')?.focus({ preventScroll: true }); };
  const setView = (value: CameraMode) => { fly(undefined);setMenu(null); world.view(value); focusCanvas(); };
  const LightIcon = ['evening','night'].includes(preset) ? Moon : ['sunrise','sunset'].includes(preset) ? Sunset : Sun;
  const operation = state.operations;
  const step = operation?.scenario.steps[operation.index];
  const stop = operation && currentStation(operation);

  const interior=state.management&&executiveVersion==='free'&&state.stage!=='cabin'&&state.cinematicShot===undefined;
  const mayFly=(state.stage==='architecture'||state.stage==='arrival'||interior)&&!state.observation&&!state.surface&&!state.panel;
  function inspect(floor:Floor|0){
    if(state.stage==='architecture'){void beginMode('management',floor);return;}
    if(!world.observe({floor,labels:true}))return;
    fly(undefined);setMenu(null);focusCanvas();
  }
  useEffect(()=>{if(!mayFly){fly(undefined);setMenu(prev=>prev==='flight'?null:prev);}},[mayFly]);
  useEffect(()=>{
    if(!stats||!active)return;
    const poll=setInterval(()=>{
      const data=stage.current?.querySelector('canvas')?.dataset,el=output.current;
      if(!data||!el)return;
      const reading=(data.renderFps??'—')+' FPS  ·  '+(data.drawCalls??'—')+' draw  ·  '+(data.triangles??'—')+' △';
      if(el.value!==reading)el.value=reading;
    },650);
    return ()=>clearInterval(poll);
  },[stats,active]);
  const en=language==='en';
  return <TourMusicProvider active={active&&ready&&!offline&&graphics==='ready'} language={language}>
  <section className="ed-section sim-section" id="trai-nghiem-3d" aria-labelledby="sim-title">
    <div className="sim-heading">
      <div><p className="ed-label">Aurelia Grand Saigon</p><h2 id="sim-title">Sa bàn 3D - Aurelia - <em>Maison An</em></h2></div>
      <p>{t('Kiến trúc khách sạn và minh họa hệ thống điều phối Multi-Agent AI tại 88 Đồng Khởi, Sài Gòn.')}</p>
    </div>
    <div className="sim-frame" data-expanded={expanded} data-engaged={engaged} ref={frame} onKeyDown={keyDown}
      onPointerDownCapture={(event) => { if (event.target instanceof HTMLCanvasElement) focusCanvas(); }}
      onFocusCapture={(event) => { if (event.target instanceof HTMLCanvasElement) setEngaged(true); }}
      onKeyUp={(event) => world.keys.delete(event.key.toLowerCase())}
      onBlur={(event) => { world.keys.clear(); if (!event.currentTarget.contains(event.relatedTarget)) setEngaged(false); }}>
      <div ref={stage} className="sim-stage" data-observing={!!state.observation} data-folded={folded} data-stage={state.stage} data-floor={state.floor} data-camera={state.camera}
        data-staff-lift={state.staffPhase} data-executive-door={Boolean(state.managementDoor)} data-executive-seat={Boolean(state.executiveSeated)}
        data-greeting={state.greeting} data-inside={String(Boolean(state.boardroomInside))} data-walking={String(Boolean(state.destination))}
        data-cinematic={state.cinematicShot} data-led-slide={state.managementSlide} data-executive-speaker={state.managementSpeaker}
        data-light={preset} data-lift={state.lift.phase} data-water={state.water} data-pose={state.pose} data-keycard={state.keycard}
        data-room-open={state.door} data-assigned={state.assigned} data-scenario={state.scenario} data-drink-phase={state.drink?.phase}
        data-action={state.action} data-interaction={state.interaction} data-outfit={state.outfit} data-swim-style={state.swimStyle}
        data-mode={state.management ? 'management' : operation?.mode ?? 'guest'} data-operations={operation?.scenario.id} data-operation-step={operation?.index} data-operation-status={operation?.status}
        data-service={state.dayPass?.service} data-tea-phase={state.teaOrder?.phase} data-destination={state.destination?.join(',')}
        data-curtain={Boolean(state.fixtures.curtain)} data-lamp={state.fixtures.lamp !== false} data-tv={Boolean(state.fixtures.tv)}
        data-minibar={Boolean(state.fixtures.minibar)} data-fridge={Boolean(state.fixtures.fridge)} data-bath={Boolean(state.fixtures.bathdoor)}>
        <div className="sim-viewport">
        {!state.management&&!operation&&state.stage!=='architecture'&&<Suspense fallback={null}>
          <GuestDesk state={state} world={world} focus={focusCanvas} setPreset={setPreset}/>
        </Suspense>}
        <img src={poster} className="sim-poster" width={1280} height={800} alt={t('Sa bàn kiến trúc Aurelia Grand Saigon')} loading="lazy" />
        {ready && graphics === 'ready' && !failure && <div className="sim-canvas" hidden={lost} inert={Boolean(state.surface)}>
          <RendererBoundary key={retry} failed={onFailure}><Suspense fallback={<p className="sim-brief" role="status">{t('Đang tải sa bàn 3D…')}</p>}>
            <ShowcaseScene {...{ world, state, preset, quality, active, engaged,flight:mayFly?flight:undefined,layers }} onContext={setLost} />
          </Suspense></RendererBoundary>
          {!flight&&state.stage==='architecture'&&state.camera!=='cutaway'&&!menu&&
            <button className="sim-world-prompt sim-entry" type="button" data-object="entry"
              onClick={()=>world.interact('entry')}>{t('Khám phá từ lối vào')} <span aria-hidden="true">↗</span></button>}
        </div>}
        {!ready && <button type="button" className="sim-load" onClick={() => setReady(true)}>{t('Mở sa bàn 3D')}</button>}
        {offline && <div className="sim-availability" role="status">
          {t(lost ? 'Đang khôi phục đồ họa…' : 'Đang hiển thị phối cảnh kiến trúc.')}
          <button type="button" onClick={reconnect}>{t('Thử lại đồ họa')}</button>
        </div>}
        {state.privacy && <div className="sim-privacy" aria-label={t('Đang thay trang phục')} />}
        {state.management&&!state.observation&&!state.surface&&!flight&&!menu&&state.cinematicShot===undefined&&<>

          {state.stage!=='cabin'&&state.focus&&['staff-reader','doors'].includes(state.focus)&&
            (state.focus==='doors'? !state.greeting:world.canReachLift())&&
            <button type="button" className="ma-proximity" data-use={state.focus} data-bellboy={state.focus==='doors'?true:undefined}
              onClick={()=>{world.interact(state.focus!);focusCanvas()}}>
              {state.focus==='doors'?'Chào Bellboy':state.focus==='staff-reader'?'Gọi thang nội bộ':'Bước vào cabin'}
            </button>}
        </>}
        {state.queuedStaffCall&&!state.observation&&<div className="sim-access-note" role="status">
          {t('Đã gọi thang. Vui lòng chờ xe phục vụ ra khỏi cabin.')}
        </div>}
        {state.staffDenied && <div className="sim-access-note" role="status">
          {t('Khu vực nội bộ — Chỉ dành cho nhân sự Aurelia Grand Saigon.')}
          <button type="button" onClick={()=>world.dismissStaffMessage()}>{t('Đóng')}</button>
        </div>}
        </div>
        {state.stage!=='architecture'&&<button type="button" className="pa-mini" title={t('Sơ đồ tầng')} aria-label={t('Sơ đồ tầng')}
          disabled={Boolean(state.surface)||state.stage==='cabin'} aria-expanded={menu==='plan'} onClick={()=>setMenu(menu==='plan'?null:'plan')}>
          <NavigationMap world={world} state={state} compact/>
          <span>{physicalFloor[state.floor]} · {world.trip?'→ '+physicalFloor[world.trip.floor]+' · '+t(level(world.trip.floor).name):t(level(state.floor).name)}</span>
        </button>}
        {stats&&<output className="ma-fps" ref={output}/>}
        <div className="sim-tools"  aria-label={t('Điều khiển sa bàn')} inert={Boolean(state.surface&&executiveVersion==='free')}>
          <button type="button" title={t('Chế độ trải nghiệm')} aria-label={t('Chế độ trải nghiệm')} aria-expanded={menu === 'modes'} onClick={() => {
            setMenu(menu === 'modes' ? null : 'modes');
            if (!simulation) void import('./operationsScenarios').then(setSimulation);
          }}><Gamepad2 size={17}/></button>
          {(state.stage==='architecture'||interior)&&<>
            <button type="button" title={en?'Facade':'Mặt tiền'} aria-label={en?'Facade':'Mặt tiền'} onClick={()=>setView('exterior')}><Building2 size={16}/></button>
            <button type="button" title={en?'Reception lobby':'Sảnh lễ tân'} aria-label={en?'Reception lobby':'Sảnh lễ tân'} onClick={()=>inspect(1)}><ConciergeBell size={16}/></button>
            <button type="button" title={en?'Floor cutaway':'Mặt cắt các tầng'} aria-label={en?'Floor cutaway':'Mặt cắt các tầng'} onClick={()=>inspect(0)}><Layers size={16}/></button>
          </>}
          {!state.management && <button type="button" title={t('Góc nhìn')} aria-label={t('Góc nhìn')} aria-expanded={menu === 'camera'} onClick={() => setMenu(menu === 'camera' ? null : 'camera')}><Aperture size={17} /></button>}
          {state.stage !== 'architecture' && state.stage!=='cabin' && <button type="button" title={t('Điểm tương tác')} aria-label={t('Điểm tương tác')} aria-expanded={menu === 'objects'} onClick={() => setMenu(menu === 'objects' ? null : 'objects')}><MapPin size={16} /></button>}
          <button type="button" title={lighting[preset].time + ' ' + t(lighting[preset].label)} aria-label={t('Ánh sáng')} aria-expanded={menu === 'lights'} onClick={() => setMenu(menu === 'lights' ? null : 'lights')}><LightIcon size={17} /></button>
          {mayFly&&<button type="button" aria-label="Flycam" title="Flycam" aria-expanded={menu==='flight'} onClick={()=>setMenu(menu==='flight'?null:'flight')}>◎</button>}
          <TourMusicButton/>
          <button type="button" title={t('Đồ họa')} aria-label={t('Đồ họa')} aria-expanded={menu === 'graphics'} onClick={() => setMenu(menu === 'graphics' ? null : 'graphics')}><Settings2 size={16} /></button>
          <button type="button" title={t('Đặt lại trải nghiệm')} aria-label={t('Đặt lại trải nghiệm')} onClick={reset}><RotateCcw size={16} /></button>
          <button type="button" title={t(full || expanded ? 'Thoát toàn màn hình' : 'Toàn màn hình')} aria-label={t(full || expanded ? 'Thoát toàn màn hình' : 'Toàn màn hình')} onClick={() => void fullscreen()}>
            {full || expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button type="button" title={t('Trợ giúp')} aria-label={t('Trợ giúp')} aria-expanded={menu === 'help'} onClick={() => setMenu(menu === 'help' ? null : 'help')}><CircleHelp size={17} /></button>
        </div>
        {(full||expanded)&&<button className="sim-fold" onClick={()=>{fold(!folded);setMenu(null);}} aria-label={folded?'Mở công cụ':'Thu gọn công cụ'}>{folded?'⌃':'⌄'}</button>}
        {menu && <div className="sim-options"  aria-label={t(menu==='flight'?'Flycam':menu === 'camera' ? 'Chọn góc nhìn' : menu === 'graphics' ? 'Chất lượng đồ họa' : menu === 'objects' ? 'Điểm tương tác' : menu === 'lights' ? 'Ánh sáng' : menu === 'modes' ? 'Chế độ trải nghiệm' : 'Cách điều khiển')}>
          {menu==='plan'&&<NavigationMap world={world} state={state} close={()=>{setMenu(null);focusCanvas()}}/>}
          {menu === 'modes' && <>
            <small>{language==='en'?'Shared visit · saved locally':'Cùng phiên sa bàn · tự lưu trên máy'}</small>
            <button type="button" data-third-person onClick={()=>{
              if(state.camera==='follow'){setView(previousView.current);return;}
              previousView.current=state.stage==='architecture'?'exterior':state.camera;
              if(state.stage==='architecture')void beginMode('management',undefined,true);
              else setView('follow');
            }}>{state.camera==='follow'?(en?'First-person view':'Góc nhìn thứ nhất'):(en?'Third-person view':'Góc nhìn thứ 3')}</button>
            {!state.management&&state.stage!=='architecture'&&<button data-bill onClick={()=>{setMenu(null);world.openBill();}}>{language==='en'?'My guest account':'Sổ chi tiêu của tôi'}</button>}
            <button className="sim-mode-card" type="button" data-mode-choice="guest" onClick={() => void beginMode('guest')}>
              <strong>{t('Trải nghiệm khách lưu trú')}</strong><small>{t('Khám phá phòng nghỉ, trà chiều và hồ bơi.')}</small>
            </button>
            <button className="sim-mode-card" type="button" data-mode-choice="management" onClick={() => void beginMode('management')}>
              <strong>{t('Trải nghiệm Giám đốc')}</strong><small>{t('Phòng họp')} · Aurelia Grand Saigon</small>
            </button>
            {state.management && <button type="button" onClick={() => { setMenu(null); focusCanvas(); }}>{t('Tiếp tục')}</button>}
            <button type="button" onClick={reset}>{t('Toàn cảnh')}</button>

          </>}
          {menu === 'camera' && views.filter(([n]) => state.stage !== 'architecture' || !['floor','follow','pov'].includes(n)).map(([id, name]) =>
            <button key={id} type="button" data-camera-choice={id} aria-pressed={state.camera === id} onClick={() => setView(id)}>{t(name)}</button>)}
          {menu === 'camera' && <button type="button" onClick={() => { setMenu(null); world.resetCamera(); focusCanvas(); }}>{t('Khôi phục camera')} <kbd>R</kbd></button>}
          {menu === 'objects' && spots(state).map((spot) => <button type="button" key={spot.id} data-target={spot.id}
            onClick={() => { setMenu(null); focusCanvas(); state.management?world.approachTarget(spot.id):world.interact(spot.id); }}>{t(spot.label)}</button>)}
          {menu==='objects'&&world.canCrossEntrance()&&
            <button type="button" data-cross-entrance onClick={()=>{fly(undefined);setMenu(null);focusCanvas();world.crossEntrance();}}>
              {state.returnStage?(en?'Back to the lobby':'Vào lại sảnh'):(en?'Go outside':'Ra sân đón')}
            </button>}
          {menu==='objects'&&state.stage==='arrival'&&(state.returnStage||(!state.greeting&&!state.entrance))&&!state.panel&&!state.observation&&
            <button type="button" data-garden-walk onClick={()=>{fly(undefined);setMenu(null);focusCanvas();world.visitGarden();}}>
              {en?'Garden promenade':'Lối dạo sân vườn'}
            </button>}
          {menu === 'lights' && lights.map((id) => <button type="button" key={id} data-light-choice={id} aria-pressed={preset === id}
            onClick={() => { setPreset(id); setMenu(null); }}>{lighting[id].time} · {t(lighting[id].label)}</button>)}
          {menu==='flight'&&<>
            {(interior||state.stage==='architecture')&&<>
              <b>{en?'Inside · Director mode':'Bên trong · Vai Giám đốc'}</b>
              <div className="ma-flight-levels">
                {staffDestinations.map(f=><button type="button" key={f} data-fly-floor={f} onClick={()=>inspect(f)} title={t(level(f).name)}>
                  {f===5?'RF':(en?'F':'T')+physicalFloor[f]}
                </button>)}
              </div>
              <button type="button" data-fly-floor={0} onClick={()=>inspect(0)}>{en?'Explore all floors':'Tách tầng · Xem nhân viên'}</button>
              <b>{en?'Outside':'Ngoại cảnh'}</b>
            </>}
            {flightViews.map(([id,vi,english])=><button key={id} data-flight={id} aria-pressed={flight===id} onClick={()=>{
              world.keys.clear();world.stopTrip();fly(id);setMenu(null);
            }}>{en?english:vi}</button>)}
            {flight&&<button data-land onClick={()=>{fly(undefined);setMenu(null);focusCanvas();}}>{en?'Return':'Quay lại'}</button>}
          </>}
          {menu === 'graphics' && <>
            <TourMusicVolume/>
            {(['vehicles','people','shadows'] as const).map((k,i)=><button key={k} data-layer={k}
              aria-pressed={layers[k]} onClick={()=>layersTo({...layers,[k]:!layers[k]})}>
              {(en?['Vehicles','People','Shadows']:['Xe','Nhân vật','Bóng đổ'])[i]}</button>)}
            <button data-stats aria-pressed={stats} onClick={()=>showStats(!stats)}>{en?'Performance':'Hiệu năng'}</button>
            {([['auto','Tự động'],['high','Cao'],['medium','Trung bình'],['low','Nhẹ']] as [Quality,string][]).map(([id, name]) =>
              <button type="button" key={id} data-quality={id} aria-pressed={quality === id} onClick={() => { setQuality(id); setMenu(null); }}>{t(name)}</button>)}
            <button type="button" aria-pressed={sound} onClick={() => setSound(world.changeSound())}>
              {sound ? <Volume2 size={15} /> : <VolumeX size={15} />} {t('Âm thanh sa bàn')}
            </button>
          </>}
          {menu === 'help' && <p>{t('Bấm sàn để đi, bấm vật thể để tương tác. Kéo để xoay, cuộn hoặc chụm ngón để thu phóng. WASD hoặc phím mũi tên để đi, E tương tác, V đổi góc nhìn, R khôi phục camera, Esc hủy.')}</p>}
        </div>}
        {state.management && <Suspense fallback={null}>
          {executiveVersion==='free'?
            <ExecutiveWorkspace key={managementRun} {...{state,world,focusCanvas,reset,setPreset,entryFloor}} hidden={Boolean(menu)}/>:
          executiveVersion==='simulation'?
            <SimulationPanel key={managementRun} {...{state,world,focusCanvas,setPreset}} hidden={Boolean(menu)}/>:
            <Management key={managementRun} {...{state,world,focusCanvas,setPreset}} hidden={Boolean(menu)}/>}
        </Suspense>}
        {operation && !menu && !state.panel && <aside className="sim-mission" aria-label={t('Nhiệm vụ hiện tại')}>
          <strong>{operation.scenario.id} · {t(operation.scenario.title)}</strong>
          {operation.status === 'complete' ? <>
            <p>{t(operation.scenario.completion)}</p>{operation.outcome && <p>{t(operation.outcome)}</p>}
            <button type="button" data-repeat-simulation onClick={() => {
              if (simulation) world.startOperations(simulation.newOperations(operation.mode,operation.role,operation.scenario.id));
            }}>{t('Chạy lại kịch bản')}</button>
          </> : <>
            <p>{operation.index + 1}/{operation.scenario.steps.length} · {step && t(step.task)}</p>
            {stop && <small>{t(level(stations[stop].floor).name)}</small>}
            <button type="button" data-operation-go disabled={operation.status === 'playing' || !stop || !['idle','ready'].includes(state.lift.phase)}
              onClick={() => { focusCanvas(); world.goToOperation(); }}>{t(operation.status === 'playing' ? 'Đang thực hiện' : 'Đến vị trí nhiệm vụ')}</button>
          </>}
        </aside>}
        {flight&&mayFly&&!menu&&<div className="sim-actions"><button data-land onClick={()=>{fly(undefined);focusCanvas();}}>{en?'Exit Flycam':'Thoát Flycam'}</button></div>}
        {!flight&&!menu && !state.panel && <div className="sim-actions">
          {state.water && !['ENTER_POOL','EXIT_POOL','DRY_OFF'].includes(state.action ?? '') && <>
            {([['freestyle','Bơi sải'],['breaststroke','Bơi ếch'],['float','Nổi thư giãn']] as const).map(([id,label]) =>
              <button type="button" key={id} data-stroke={id} aria-pressed={state.swimStyle === id} onClick={() => { world.setSwimStyle(id); focusCanvas(); }}>{t(label)}</button>)}
            <button type="button" data-choice="exit-pool" onClick={() => world.interact('ladder')}>{t('Lên khỏi hồ')}</button>
          </>}
          {state.interaction && !state.water && <>
            {['LYING','SLEEPING'].includes(state.action ?? '') && <button type="button" data-choice="sleep" onClick={() => world.sleep()}>{t(state.action === 'SLEEPING' ? 'Thức dậy' : 'Ngủ')}</button>}
            <button type="button" data-choice="leave-seat" onClick={() => { world.endActivity(); focusCanvas(); }}>{t('Rời vị trí')}</button>
          </>}
        </div>}
        {hint && !flight && !state.observation && !menu && !state.surface && <p className="sim-brief" role="status">{t('Bấm sàn để đi. Bấm vật thể để tự đến gần và tương tác.')}</p>}
        {state.lift.phase === 'travel' && <p className="sim-elevator-status" role="status">{t('Thang máy · Tầng')} {physicalFloor[state.lift.displayed]} → {state.lift.to&&physicalFloor[state.lift.to]}</p>}
        {state.stage === 'roof' && state.teaSeated && state.teaOrder && !state.panel &&
          <p className="sim-elevator-status" role="status" aria-label={t('Tiến độ phục vụ trà')}>
            {t({ preparing: 'Đang chuẩn bị trà và bánh…', serving: 'Nhân viên đang mang khay đến bàn…',
              pouring: 'Nhân viên đang rót trà…', served: 'Trà đã được phục vụ.' }[state.teaOrder.phase])}
          </p>}
      </div>
    </div>
  </section></TourMusicProvider>;
}

