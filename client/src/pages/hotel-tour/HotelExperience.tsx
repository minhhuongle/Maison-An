import {RoomPhone} from './RoomPhone';
import {canDial,status} from './roomCalls';
import type {Target} from './journey';
import { Component, lazy, Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import {resolveView} from './resolveView';
import {isCityCamera} from './transit';
import { Menu, Globe2, Factory,LandPlot,PersonStanding,Hospital,Shield,ShoppingBasket,Aperture, Building2, ConciergeBell, Clock3, ChevronRight, ChevronDown, MapPinned, CircleHelp, Gamepad2, MapPin, Maximize2, Minimize2, RotateCcw, Settings2, Volume2, VolumeX } from 'lucide-react';
import { controlKeys, currentStation, Journey, spots, type CameraMode } from './journey';

import { level, physicalFloor, type Floor } from './building';
import { staffDestinations } from './executiveLayout';
import {NavigationMap} from './NavigationMap';

import './staffJourney.css';
import { stations } from './operationsLayout';
import {seasons,type Season} from './estate';
import {rewindVouchers} from './commerce/mascotRewards';
import {CatActions} from './MascotDieu';
import './estate.css';
import * as simulation from './operationsScenarios';
import {ArchitecturalFallback} from "./ArchitecturalFallback";
import {Plane,Ship,Bus,TrainFront,Route,Waves,Hotel} from "lucide-react";
import { SpeedDrop } from './SpeedDrop';
import { lightingAtMinute, lighting, type Lighting, type Quality } from './showcaseState';
import { useLandingLanguage } from '../../i18n/LandingLanguageContext';
import './showcase.css';
import './site.css';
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
const seasonIcons:Record<Season,string>={'Xuân':'🌸','Hạ':'☀️','Thu':'🍁','Đông':'❄️'};
const modes=['management','guest','tour'] as const;
type Role=typeof modes[number];
const destinations=[
 ['panorama','Aurelia Grand Saigon',Hotel],['rooftop','Sân thượng & Hồ bơi (RF)',Waves],
 ['airport','Sân bay Quốc tế',Plane],['marina','Bến cảng & Bến tàu',Ship],
 ['coach','Bến xe khách',Bus],['rail','Ga đường sắt',TrainFront],
 ['hospital','Bệnh viện Đa khoa',Hospital],
 ['police','Sở Cảnh sát',Shield],['market','Siêu thị',ShoppingBasket],['land','Thẩm định đất đai',LandPlot],['roads','Đường phố & Giao thông',Route],
 ['plant','Nhà máy xử lý rác',Factory]
] as const;
const views: [CameraMode, string][] = [['overview','Toàn cảnh'], ['exterior','Đường phố'],
  ['follow','Góc nhìn thứ 3'], ['pov','Góc nhìn thứ 1']];

function SiteClock({world,preset,focus}:{world:Journey;preset:Lighting;focus:()=>void}){
 const minute=useSyncExternalStore(world.subscribeClock,world.readMinute)??lighting[preset].hour*60;
 const [open,toggle]=useState(false);
 const root=useRef<HTMLDivElement>(null),id=useId();
 const {language}=useLandingLanguage(),en=language==='en';
 const time=(n:number)=>[Math.floor(n/60),n%60].map(k=>String(k).padStart(2,'0')).join(':');
 useEffect(()=>{
   if(!open)return;
   const close=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))toggle(false)};
   document.addEventListener('pointerdown',close,true);
   return ()=>document.removeEventListener('pointerdown',close,true);
 },[open]);
 return <div className="scene-time" ref={root} onKeyDown={e=>{
   e.stopPropagation();
   if(e.key==='Escape'){e.preventDefault();toggle(false);focus()}
 }}>
  <button className="site-clock" type="button" aria-expanded={open} aria-controls={id}
    aria-label={en?'Scene time':'Giờ sa bàn'} onClick={()=>toggle(!open)}>
    <Clock3 size={15}/><time dateTime={time(minute)}>{time(minute)}</time>
  </button>
  {open&&<section id={id} className="scene-picker">
    <strong>{en?'Scene time':'Giờ sa bàn'}</strong>
    <input aria-label={en?'Time':'Giờ'} type="time" value={time(minute)}
      onChange={e=>world.seekScene(e.target.valueAsNumber/60000)}/>
    <input aria-label={en?'Scrub':'Tua giờ'} type="range" min="0" max="1439" value={minute}
      onChange={e=>world.seekScene(e.target.valueAsNumber)}/>
    {[68,480,570,840,1020,1260,1410].map(t=><button type="button" key={t} data-minute={t}
      aria-pressed={minute===t} onClick={()=>{world.seekScene(t);toggle(false);focus()}}>{time(t)}</button>)}
    <button type="button" data-live-clock onClick={()=>{world.seekScene();toggle(false);focus()}}>{en?'Live':'Hiện tại'}</button>
  </section>}
 </div>
}

function TourRate({world}:{world:Journey}){
 const [rate,set]=useState(1);
 useLayoutEffect(()=>{world.visitRate=rate;return ()=>{world.visitRate=1}},[world,rate]);
 return <SpeedDrop rate={rate} select={set}/>;
}

const placeGroups=[
  ['Khách sạn & Tiện ích lõi',destinations.slice(0,2)],
  ['Đầu mối Giao thông',destinations.slice(2,6)],
  ['Hạ tầng & Đô thị',destinations.slice(6)],
] as const;

// Measure the stage, never the viewport that this decision resizes.
function useSiteRail(stage: React.RefObject<HTMLDivElement|null>,enabled:boolean,mode:Role){
 const id=useId();
 const [drawer,setDrawer]=useState(false);
 const dockWidth=1200;
 const [choice,choose]=useState<boolean>();
 useLayoutEffect(()=>{
   choose(undefined);
   const node=stage.current;
   if(!enabled||!node)return;
   let narrow=node.clientWidth<dockWidth;
   setDrawer(narrow);
   const observer=new ResizeObserver(([entry])=>{
     const next=entry.contentRect.width<dockWidth;
     if(narrow===next)return;
     narrow=next;
     setDrawer(next);
     choose(undefined);
   });
   observer.observe(node);
   return ()=>observer.disconnect();
 },[enabled,mode,stage]);
 return {id,drawer,open:enabled&&(choice??false),choose};
}

function SiteRail({rail,inert,active,select}:{
 rail:ReturnType<typeof useSiteRail>; inert:boolean; active?:CameraMode;
 select:(id:CameraMode,section?:'cut')=>void;
}){
 const {t,language}=useLandingLanguage();
 const [tip,show]=useState<{id:string;label:string;x:number;y:number}>();
 function point(button:HTMLButtonElement,id:string,label:string){
  const nav=button.closest('nav')!;
  const bounds=nav.getBoundingClientRect(),rect=button.getBoundingClientRect();
  const top=Math.max(rect.top,button.closest('.site-places')!.getBoundingClientRect().top);
  const bottom=Math.min(rect.bottom,bounds.bottom);
  if(bottom<=top)return;
  const y=((top+bottom)/2-bounds.top)*nav.offsetHeight/bounds.height;
  show({id,label,x:nav.offsetWidth+6,y:Math.max(19,Math.min(nav.clientHeight-19,y))});
 }
 useLayoutEffect(()=>{show(undefined)},[rail.open,rail.drawer,inert,language]);
 const clear=()=>show(undefined);
 return <div className="site-navigation" data-open={rail.open} data-drawer={rail.drawer}>
  <nav id={rail.id} className="site-rail" aria-label={t('Địa điểm')} inert={inert||!rail.open}
    aria-hidden={!rail.open} onPointerLeave={clear}>
   <div className="site-rail-title"><MapPinned size={16} aria-hidden="true"/>{t('Địa điểm')}</div>
   <div className="site-places" onScroll={clear}>
     {placeGroups.map(([group,places])=><div role="group" key={group} aria-label={t(group)}>
      <div className="site-group-title" aria-hidden="true">{t(group)}</div>
      {places.map(([id,label,Icon])=><button key={id} type="button" data-camera-choice={id} aria-label={t(label)}
        aria-pressed={active===id} onPointerEnter={e=>{if(e.pointerType!=='touch')point(e.currentTarget,id,t(label));}}
        onPointerMove={e=>{if(e.pointerType!=='touch'&&tip?.id!==id)point(e.currentTarget,id,t(label));}}
        onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))point(e.currentTarget,id,t(label));}}
        onPointerLeave={clear} onBlur={clear}
        onClick={()=>{clear();if(rail.drawer)rail.choose(false);select(id,(isCityCamera(id)&&id!=='roads')||id==='rooftop'?'cut':undefined);}}>
        <Icon size={17} aria-hidden="true"/><span>{t(label)}</span>
      </button>)}
     </div>)}
   </div>
  </nav>
  {rail.open&&tip&&!inert&&<span className="site-tip" role="tooltip" data-for={tip.id} style={{left:tip.x,top:tip.y}}>{tip.label}</span>}
 </div>;
}

export default function HotelExperience() {
  useUnlockVoice();
  const clockHost=useRef<HTMLDivElement>(null);
  const { t,language,setLanguage } = useLandingLanguage();
  const [flight,fly]=useState<FlightView>();
  const [layers,layersTo]=useState({vehicles:true,people:true,shadows:true});
  const [stats,showStats]=useState(false);
  const output=useRef<HTMLOutputElement>(null);
  const [world] = useState(() => {const w=new Journey();w.season='Đông';return w}), state = useSyncExternalStore(world.subscribe, world.get);
  const preview=useSyncExternalStore(world.subscribeClock,world.readPreview);
  const [basePreset, setPreset] = useState<Lighting>('morning'), [quality, setQuality] = useState<Quality>('auto');
  const preset=preview===undefined?basePreset:lightingAtMinute(preview);
  const [ready, setReady] = useState(false), [visible, setVisible] = useState(false), [retry, setRetry] = useState(0);
  const [graphics, setGraphics] = useState<'pending' | 'ready' | 'unavailable'>('pending');
  const [failure, setFailure] = useState(false), [lost, setLost] = useState(false);
  const [full, setFull] = useState(false), [expanded, setExpanded] = useState(false), [sound, setSound] = useState(false);
  const [season,setSeason]=useState<Season>('Đông');
  const [folded,fold]=useState(false);
  const [menu, setMenu] = useState<'flight' | 'camera' | 'graphics' | 'help' | 'objects' | 'lights' | 'modes' | 'plan' | 'stays' | null>(null);

  const [hint, setHint] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [managementRun, setManagementRun] = useState(0);
  const [executiveVersion,setExecutiveVersion]=useState<'free'|'simulation'|'legacy'>('free');
  const frame = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
  const onFailure = useCallback(() => {world.stopTour();setFailure(true);}, [world]);
  const [foreground,setForeground] = useState(() => !document.hidden);
  const [released,setReleased] = useState(false);
  const inView = (visible || expanded || full) && foreground;
  const active = inView && !lost;
  useEffect(() => {
    const update = () => setForeground(!document.hidden);
    document.addEventListener('visibilitychange',update);
    return () => document.removeEventListener('visibilitychange',update);
  }, []);
  useEffect(() => {
    if (inView) { setReleased(false); return; }
    // Stop drawing immediately, delay destruction across brief scroll reversals.
    const timeout = window.setTimeout(() => {
      // A long frame may queue both exit and re-entry before the observer runs.
      // Don't dispose a visible canvas based on an obsolete exit notification.
      const rect=stage.current?.getBoundingClientRect();
      if(!document.hidden&&rect&&rect.bottom>0&&rect.top<window.innerHeight&&rect.right>0&&rect.left<window.innerWidth){
        setVisible(true);
        return;
      }
      world.stopTour();
      setReleased(true);
      setLost(false);
    }, 1500);
    return () => window.clearTimeout(timeout);
  }, [inView]);
  const [role,choose]=useState<Role>('management');
  const [tour,setTour]=useState(false);
  const [privateCar,setPrivateCar]=useState(false);
  const intro=state.stage==='architecture'&&!flight&&!tour;
  const attempted=useRef(false);
  useEffect(()=>{
    if(!lost){attempted.current=false;return;}
    if(attempted.current)return;
    const timer=window.setTimeout(()=>{attempted.current=true;reconnect()},5000);
    return ()=>clearTimeout(timer);
  },[lost]);
  const offline = failure || lost || graphics === 'unavailable';
  const rail=useSiteRail(stage,!intro&&!offline&&!released&&graphics==='ready',role);
  useEffect(() => () => world.dispose(), [world]);

  useEffect(() => {
    const target = stage.current;
    if (!target) return;
    const direct = window.location.hash === '#trai-nghiem-3d' ||
      /\/lobby-3d\/?$/.test(window.location.pathname);
    const scroll = direct ? requestAnimationFrame(() => { target.closest('section')?.scrollIntoView({ block: 'start', behavior: 'instant' }); setReady(true); }) : undefined;
    if (!('IntersectionObserver' in window)) { setVisible(true); setReady(true); return; }
    const load = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setReady(true); load.disconnect(); } }, { rootMargin: '180px' });
    const watch = new IntersectionObserver(entries => {
      const current = entries[entries.length - 1];
      if (!current) return;
      setVisible(current.isIntersecting);
      if (!current.isIntersecting) world.keys.clear();
    });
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
    setHint(true); setEngaged(true); frame.current?.querySelector<HTMLCanvasElement>('.sim-canvas canvas')?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => setHint(false), 5100);
    return () => clearTimeout(timer);
  }, [state.stage,state.returnStage]);

  async function fullscreen() {
    if (document.fullscreenElement === frame.current) { await document.exitFullscreen(); return; }
    if (expanded) { setExpanded(false); return; }
    try { if (frame.current?.requestFullscreen) { await frame.current.requestFullscreen(); return; } } catch { /* Use the in-page view. */ }
    setExpanded(true);
  }
  // The browser owns the native popup. Close it before detaching the intro
  // selector, including a programmatic role change while the picker has focus.
  function closeSeasonPicker(){
    const picker=stage.current?.querySelector<HTMLSelectElement>('.an-season select');
    picker?.setAttribute('aria-expanded','false');
    picker?.blur();
  }
  function reset() {
    closeSeasonPicker();
    rail.choose(undefined);
    rewindVouchers();
    world.rewindOperations();setTour(false);setPrivateCar(false);
    fly(undefined);world.reset(); setMenu(null); setHint(false); choose('management');setPreset('morning'); setEngaged(false);
    if (offline) reconnect();
  }
  async function beginMode(mode: Role|'legacy'|'training') {
    closeSeasonPicker();
    rail.choose(undefined);
    world.seekScene();world.keys.clear();
    setTour(mode==='tour');setPrivateCar(false);
    choose(mode==='legacy'||mode==='training'?'management':mode);
    fly(undefined);setMenu(null);
    if(mode==='tour'){
      world.reset();world.view('panorama',undefined,'cut');
    }else if (mode === 'guest') { world.reset(); world.interact('entry'); }
    else if (mode === 'management'||mode==='legacy'||mode==='training') {
      setExecutiveVersion(mode==='legacy'?'legacy':mode==='training'?'simulation':'free');setManagementRun(run=>run+1);setPreset('morning');if(mode==='management')world.startDirector();else world.startManagement();
    }


    const host=stage.current?.querySelector('.sim-viewport');
    if(host&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      host.animate([{opacity:.38,transform:'scale(1.045)'},{opacity:1,transform:'scale(1)'}],{duration:720,easing:'ease-out'});
    }
    focusCanvas();
  }
  function reconnect() {
    setGraphics('pending'); setFailure(false); setLost(false); setRetry((version) => version + 1);
  }
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if(event.key==='Escape'&&rail.open&&!menu&&!state.surface&&!state.phone&&!state.panel&&
       !event.nativeEvent.isComposing&&!(event.target instanceof HTMLElement&&event.target.closest('input,textarea,select,[role=listbox]'))){
      event.preventDefault();event.stopPropagation();
      rail.choose(false);focusCanvas();return;
    }
    if(tour&&event.key===' '&&!event.nativeEvent.isComposing&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
      // Space is a camera command only on the viewport. Prevent an accidental
      // repeat on a dock button without swallowing typing or select shortcuts.
      if(event.target instanceof HTMLCanvasElement){
        event.preventDefault();
        if(!menu&&!event.repeat)setView('overview');
      }else if(event.target instanceof HTMLElement&&event.target.closest('button')&&!event.target.closest('.site-navigation,.site-top'))event.preventDefault();
      return;
    }
    if(state.meetingInvite&&event.key==='Escape'){event.preventDefault();world.dismissMeetingInvite();focusCanvas();return;}
    if(world.tour){
      if(event.key==='Escape'){if(menu)setMenu(null);else world.stopTour();}
      return;
    }
    if(state.phone){if(event.key==='Escape')world.dial(false);return;}
    if(state.observation&&!event.nativeEvent.isComposing&&['Escape','r','R'].includes(event.key)){
      if(menu)setMenu(null);else{world.observe();world.resetCamera();focusCanvas();}
      return;
    }
    if(state.observation||event.nativeEvent.isComposing||event.keyCode===229||event.target instanceof HTMLElement&&(event.target.closest('input,textarea,select')||event.target.isContentEditable))return;
    const key = event.key.toLowerCase();
    if(flight){
      if(key==='escape'){fly(undefined);setMenu(null);}
      return;
    }
    if(state.stage==='cabin'&&!event.repeat&&/^[1-7r]$/.test(key)){
      event.preventDefault();
      const n=key==='r'?staffDestinations.length:Number(key);
      if(state.staffPhase==='IDLE')world.interact('lift-'+staffDestinations[n-1] as Target);
      else world.chooseStaffFloor(n);
      return;
    }
    if (key === 'escape') {
      if (menu) setMenu(null);
      else if (state.stage==='suite'&&!state.management) {world.leaveService();focusCanvas();}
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
    if (key === 'e' && state.stage!=='architecture' && !event.repeat) { event.preventDefault(); world.useNearest(); return; }
    if (key === 'v' && !event.repeat) { event.preventDefault(); world.toggleCamera(); return; }
    if (key === 'r' && !event.repeat) { event.preventDefault(); world.resetCamera(); return; }
    if (state.stage !== 'architecture' && controlKeys.includes(key)) {
      event.preventDefault();
      if(event.repeat&&!world.keys.has(key))return;
      if (!['follow','pov','closeup'].includes(state.camera)) world.returnToGuest();
      if(world.trip)world.stopTrip();
      world.keys.add(key);
    }
  }
  const focusCanvas = () => { setEngaged(true); frame.current?.querySelector<HTMLCanvasElement>('.sim-canvas canvas')?.focus({ preventScroll: true }); };
  const setView = (value: CameraMode,section?:'cut') => {
    fly(undefined);setMenu(null);
    if(state.observation)world.observe();
    world.view(value==='overview'&&state.stage!=='architecture'?'panorama':value,undefined,section);
    focusCanvas();
  };

  const operation = state.operations;
  const step = operation?.scenario.steps[operation.index];
  const stop = operation && currentStation(operation);

  const interior=state.management&&executiveVersion==='free'&&state.stage!=='cabin'&&state.cinematicShot===undefined;
  const mayFly=!world.tour&&(state.stage==='architecture'||state.stage==='arrival'||interior)&&!state.observation&&!state.surface&&!state.panel;
  function inspect(floor:Floor){
    if(!tour)return;
    const reset=state.observation?.floor===floor;
    if(state.observation)world.observe();
    // Do not inherit a rooftop-only render pass when opening a cross-section.
    world.view('panorama',undefined,'cut');
    if(!reset)world.observe({floor,labels:true});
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
  const sessionLabel=lost?'Đang khôi phục đồ họa…':offline?'Đồ họa ngoại tuyến':
    !active||released?'Tạm dừng':'Phiên cục bộ';
  function changeSeason(choice:Season){
    world.season=choice;setSeason(choice);setEngaged(true);
  }
  const observed=state.observation&&resolveView(world.work,state.observation).floor;
  const floor=observed??state.floor;
  const place=flight?undefined:observed?observed===5?'rooftop':'panorama':state.camera;
  const destination=destinations.find(([id])=>id===place);
  const activePlace=destination?.[0]??(flight||place==='overview'?undefined:floor===5?'rooftop':'panorama');
  const flightLabel=flightViews.find(([id])=>id===flight);
  const cityOverview=tour&&!flight&&!observed&&place==='overview';
  const location=cityOverview?(en?'City':'Thành phố'):flightLabel?'Flycam':destination&&place!=='panorama'?t(destination[1]):(en?'Hotel':'Khách sạn');
  const detail=flightLabel?flightLabel[en?2:1]:
    place==='rooftop'?'RF':place==='roads'?(en?'Traffic':'Giao thông'):
    !observed&&(destination||place==='overview'||place==='exterior'||place==='cutaway'||place==='flythrough')?
      state.section==='cut'||place==='cutaway'?(en?'Section':'Mặt cắt dọc'):place==='exterior'?t('Mặt tiền'):t('Toàn cảnh'):
    (floor===5?'RF':(en?'L':'T')+physicalFloor[floor])+' · '+t(level(floor).name);
  return <TourMusicProvider active={active&&ready&&!offline&&graphics==='ready'} language={language}>
  <section className="ed-section sim-section" id="trai-nghiem-3d" aria-labelledby="sim-title">
    <div className="sim-heading">
      <div><p className="ed-label">Aurelia Grand Saigon</p><h2 id="sim-title">Sa bàn <em>3D</em></h2></div>
      <p>{t('Kiến trúc khách sạn và minh họa hệ thống điều phối Multi-Agent AI tại 88 Đồng Khởi, Sài Gòn.')}</p>
    </div>
    <div className="sim-frame" data-expanded={expanded} data-engaged={engaged} ref={frame} onKeyDown={keyDown}
      onPointerDownCapture={(event) => { if (event.target instanceof HTMLCanvasElement) { if(rail.drawer&&rail.open)rail.choose(false);focusCanvas(); } }}
      onFocusCapture={(event) => { if (event.target instanceof HTMLCanvasElement) setEngaged(true); }}
      onKeyUp={(event) => world.keys.delete(event.key.toLowerCase())}
      onBlur={(event) => { world.keys.clear(); if (!event.currentTarget.contains(event.relatedTarget)) setEngaged(false); }}>
      <div ref={stage} className="sim-stage" data-docked={rail.open&&!rail.drawer} data-observing={!!state.observation} data-folded={folded} data-stage={state.stage} data-floor={state.floor} data-camera={state.camera} data-section={state.section}
        data-staff-lift={state.staffPhase} data-executive-door={Boolean(state.managementDoor)} data-executive-seat={Boolean(state.executiveSeated)}
        data-greeting={state.greeting} data-inside={String(Boolean(state.boardroomInside))} data-walking={String(Boolean(state.destination))}
        data-cinematic={state.cinematicShot} data-led-slide={state.managementSlide} data-executive-speaker={state.managementSpeaker}
        data-light={preset} data-auto-progress={world.tour?.percent??0} data-lift={state.lift.phase} data-water={state.water} data-pose={state.pose} data-keycard={state.keycard}
        data-room-open={state.door} data-assigned={state.assigned} data-scenario={state.scenario} data-drink-phase={state.drink?.phase}
        data-action={state.action} data-interaction={state.interaction} data-outfit={state.outfit} data-swim-style={state.swimStyle}
        data-mode={tour?'tour':intro?'intro':state.management ? 'management' : operation?.mode ?? 'guest'} data-operations={operation?.scenario.id} data-operation-step={operation?.index} data-operation-status={operation?.status}
        data-service={state.dayPass?.service} data-tea-phase={state.teaOrder?.phase} data-destination={state.destination?.join(',')}
        data-curtain={Boolean(state.fixtures.curtain)} data-lamp={state.fixtures.lamp !== false} data-tv={Boolean(state.fixtures.tv)}
        data-minibar={Boolean(state.fixtures.minibar)} data-fridge={Boolean(state.fixtures.fridge)} data-bath={Boolean(state.fixtures.bathdoor)}>
        {!intro&&<div className="site-top">
          <div className="site-identity">
            <button type="button" className="site-toggle" aria-controls={rail.id} aria-expanded={rail.open}
              aria-label={t(rail.open?'Đóng danh sách địa điểm':'Mở danh sách địa điểm')}
              disabled={offline||released||graphics!=='ready'||!!state.surface}
              onClick={()=>{setMenu(null);rail.choose(!rail.open);focusCanvas()}}>
              <Menu size={19} aria-hidden="true"/>
            </button>
            <div className="site-brand">Aurelia Grand Saigon <small>Maison An</small></div>
          </div>
          <div className="site-breadcrumb" title={location+' / '+detail}>
            <span>{location}</span><ChevronRight size={14} aria-hidden="true"/><b>{detail}</b>
          </div>
          <div className="site-controls">
            <span className="site-session" data-live={sessionLabel==='Phiên cục bộ'} title={t(sessionLabel)} aria-label={t(sessionLabel)} role="status">
              <span>{t(sessionLabel)}</span>
            </span>
            <div className="site-language" role="group" aria-label={t('Ngôn ngữ')}>
              <Globe2 size={15} aria-hidden="true"/>
              {(['vi','en'] as const).map(code=><button type="button" key={code} lang={code}
                aria-pressed={language===code} aria-label={code==='vi'?'Tiếng Việt':'English'}
                onClick={()=>{setLanguage(code);focusCanvas()}}>{code.toUpperCase()}</button>)}
            </div>
            <label className="site-season">
              <span aria-hidden="true">{seasonIcons[season]}</span>
              <select aria-label={en?'Season':'Mùa trong năm'} value={season} onChange={e=>{changeSeason(e.target.value as Season);focusCanvas()}}>
                {seasons.map(s=><option key={s} value={s}>{en?({Xuân:'Spring',Hạ:'Summer',Thu:'Autumn',Đông:'Winter'})[s]:s}</option>)}
              </select>
              <ChevronDown size={13} aria-hidden="true"/>
            </label>
            <SiteClock key={role+String(lost)} world={world} preset={preset} focus={focusCanvas}/>
          </div>
        </div>}
        {!intro&&<SiteRail rail={rail} inert={!!state.surface} active={activePlace} select={setView}/>}
        <div className="sim-viewport" data-intro={intro}>

        {!world.tour&&state.stage!=='architecture'&&<CatActions world={world}/>}
        {!state.management&&!operation&&state.stage!=='architecture'&&<Suspense fallback={null}>
          <GuestDesk choose={menu==='stays'} closePicker={()=>setMenu(null)} clockHost={clockHost} privateCar={privateCar} returned={()=>setPrivateCar(false)} state={state} world={world} focus={focusCanvas} setPreset={setPreset}/>
        </Suspense>}
        {(offline||!ready||graphics!=='ready'||released)&&<ArchitecturalFallback winter={season==='Đông'}/>}
        {ready && !released && graphics === 'ready' && !failure && <div className="sim-canvas" hidden={lost} inert={Boolean(state.surface)}>
          <RendererBoundary key={retry} failed={onFailure}><Suspense fallback={<p className="sim-brief" role="status">{t('Đang tải sa bàn 3D…')}</p>}>
            <ShowcaseScene tour={tour} inputBlocked={!!menu||lost} {...{ world, state, preset, quality, active, engaged,flight:mayFly?flight:undefined,layers }} onContext={setLost} />
          </Suspense></RendererBoundary>
          {intro&&!menu&&<div className="an-invite">
            <section className="an-invite-card" aria-label="Aurelia Grand Saigon">
              <small>✦　88 ĐỒNG KHỞI　·　SÀI GÒN</small>
              <h3>Aurelia Grand Saigon</h3>
              <p>{en?'Choose your hotel experience.':'Chọn cách bạn muốn khám phá khách sạn.'}</p>
              <div role="group" aria-label={en?'Choose a role':'Chọn vai trò'}>
                {modes.map(r=><button key={r} type="button" data-role-choice={r} aria-pressed={role===r} onClick={()=>choose(r)}>
                  <strong>{r==='tour'?(en?'Tour':'Tham quan'):r==='management'?(en?'Director':'Giám đốc'):(en?'Hotel guest':'Khách hàng')}</strong>
                  <span>{r==='tour'?(en?'Architecture · Floor views':'Kiến trúc · Quan sát từng tầng'):r==='management'?(en?'Operations & management':'Điều hành & Quản trị'):(en?'Stay':'Lưu trú')}</span>
                </button>)}
              </div>
              <button className="an-start" onClick={()=>void beginMode(role)}>{en?'Start experience':'Bắt đầu trải nghiệm'} <span aria-hidden="true">→</span></button>
            </section>
          </div>}
        </div>}
        {!ready && <button type="button" className="sim-load" onClick={() => setReady(true)}>{t('Mở sa bàn 3D')}</button>}
        {offline && <div className="sim-availability" role="status">
          {t(lost ? 'Đang khôi phục đồ họa…' : 'Đang hiển thị phối cảnh kiến trúc.')}
          <button type="button" onClick={reconnect}>{t('Thử lại đồ họa')}</button>
        </div>}
        {!world.tour&&state.phone&&canDial(state)&&<RoomPhone world={world} state={state}/>}
        {!world.tour&&!state.phone&&state.dispatch&&state.dispatch.phase<4&&<div className="room-progress" role="status">{state.dispatch.room} · {status(state.dispatch)}</div>}
        {!world.tour&&state.stage==='suite'&&!isCityCamera(state.camera)&&!state.management&&!state.observation&&!menu&&!state.phone&&<nav className="an-suite" aria-label="Tiện ích trong phòng">
          {!state.panel&&!state.interaction&&(!state.destination)&&(['bed','minibar','tv','shower','wardrobe'] as const).map((id,i)=>
            <button key={id} data-amenity={id} onClick={()=>{world.roomService(id);focusCanvas();}}>{['Nằm nghỉ','Mini-bar','Xem TV','Đi tắm','Thay đồ'][i]}</button>)}
          {canDial(state)&&<button onClick={()=>world.dial()}>☎ 1807</button>}
          <button data-skip-room onClick={()=>{world.leaveService();focusCanvas();}}>Bỏ qua · Thoát góc nhìn (Esc)</button>
        </nav>}
        {state.privacy && <div className="sim-privacy" aria-label={t('Đang thay trang phục')} />}
        {state.management&&!state.observation&&!state.surface&&!flight&&!menu&&state.cinematicShot===undefined&&<>

          {state.stage!=='cabin'&&state.focus&&['staff-reader','lift-call','doors'].includes(state.focus)&&
            (state.focus==='doors'? !state.greeting:state.focus==='lift-call'||world.canReachLift())&&
            <button type="button" className="ma-proximity" data-use={state.focus} data-bellboy={state.focus==='doors'?true:undefined}
              onClick={()=>{world.selectHotspot(state.focus!);focusCanvas()}}>
              {state.focus==='doors'?'Chào Bellboy':state.focus==='staff-reader'?'Gọi thang B':'Gọi thang A'}
            </button>}
        </>}
        {!world.tour&&state.stage==='cabin'&&!state.surface&&<div className="an-floor-pad" aria-label="Chọn tầng">
          {staffDestinations.map((id,i)=><button type="button" key={id} data-stop={physicalFloor[id]}
            disabled={id===6&&!state.management||!!state.dayPass&&id!==1&&id!==5||!!state.operations&&![1,stations['guest-room'].floor,5].includes(id)}
            aria-pressed={state.floor===id} onClick={()=>{
              if(state.staffPhase==='IDLE')world.interact(('lift-'+id) as Target);
              else world.chooseStaffFloor(i+1);
              focusCanvas();
            }}>{id===5?'RF':'T'+physicalFloor[id]}</button>)}
        </div>}
        {state.queuedStaffCall&&!state.observation&&<div className="sim-access-note" role="status">
          {t('Đã gọi thang. Vui lòng chờ xe phục vụ ra khỏi cabin.')}
        </div>}
        {state.staffDenied && <div className="sim-access-note" role="status">
          {t('Khu vực nội bộ — Chỉ dành cho nhân sự Aurelia Grand Saigon.')}
          <button type="button" onClick={()=>world.dismissStaffMessage()}>{t('Đóng')}</button>
        </div>}
        </div>
        {state.stage!=='architecture'&&<button type="button" className="pa-mini" title={t('Sơ đồ tầng')} aria-label={t('Sơ đồ tầng')}
          disabled={!!world.tour||Boolean(state.surface)||state.stage==='cabin'} aria-expanded={menu==='plan'} onClick={()=>setMenu(menu==='plan'?null:'plan')}>
          <NavigationMap mapFloor={state.observation?.floor||undefined} world={world} state={state} compact/>
          <span>{physicalFloor[state.observation?.floor||state.floor]} · {world.trip?'→ '+physicalFloor[world.trip.floor]+' · '+t(level(world.trip.floor).name):t(level(state.observation?.floor||state.floor).name)}</span>
        </button>}
        {stats&&<output className="ma-fps" ref={output}/>}
        <div className="sim-tools"  aria-label={t('Điều khiển sa bàn')} inert={Boolean(state.surface&&executiveVersion==='free')}>
          <div className="an-toolgroup">
          <button type="button" title={t('Chế độ trải nghiệm')} aria-label={t('Chế độ trải nghiệm')} aria-expanded={menu === 'modes'} onClick={() => {
            setMenu(menu === 'modes' ? null : 'modes');
          }}><Gamepad2 size={17}/></button>
          {tour&&<>
            <button type="button" title={en?'Facade':'Mặt tiền'} aria-label={en?'Facade':'Mặt tiền'} onClick={()=>setView('exterior')}><Building2 size={16}/></button>
            <button type="button" title={en?'Reception lobby':'Sảnh lễ tân'} aria-label={en?'Reception lobby':'Sảnh lễ tân'} onClick={()=>inspect(1)}><ConciergeBell size={16}/></button>
          </>}
          {<button type="button" title={t('Góc nhìn')} aria-label={t('Góc nhìn')} aria-expanded={menu === 'camera'} onClick={() => setMenu(menu === 'camera' ? null : 'camera')}><Aperture size={17} /></button>}
          {state.stage !== 'architecture' && state.stage!=='cabin' && <button type="button" disabled={!!world.tour} title={t('Điểm tương tác')} aria-label={t('Điểm tương tác')} aria-expanded={menu === 'objects'} onClick={() => setMenu(menu === 'objects' ? null : 'objects')}><MapPin size={16} /></button>}
          </div><div className="an-toolgroup">
          {state.stage!=='architecture'&&!operation&&<>
            <button type="button" title="Điều khiển thủ công · Góc nhìn thứ 3" aria-label="Điều khiển thủ công · Góc nhìn thứ 3"
              aria-pressed={!flight&&!state.observation&&!world.tour&&state.camera==='follow'} disabled={!!state.panel||!!state.phone}
              onClick={()=>{if(world.tour)world.stopTour();setView('follow')}}><PersonStanding size={18}/></button>
            <span className="an-play" title={state.management?'Quản trị thao tác trực tiếp — chuyển sang Lưu trú để dùng Auto Play':undefined}>
              <button type="button" className="stay-trigger" aria-expanded={menu==='stays'}
                disabled={!!state.management||!!world.tour||offline||released||!!state.panel||!!state.phone||!!flight}
                onClick={()=>setMenu(menu==='stays'?null:'stays')}>▶ Auto Play</button>
            </span>
          </>}
          {mayFly&&<button type="button" aria-label="Flycam" title="Flycam" aria-expanded={menu==='flight'} onClick={()=>setMenu(menu==='flight'?null:'flight')}>◎</button>}
          </div>
          {tour&&<TourRate world={world}/>}
          {intro&&<label className="an-season"><span aria-hidden="true" key={season}>{seasonIcons[season]}</span><select value={season} aria-label="Chuyển mùa" onChange={e=>changeSeason(e.target.value as Season)}>{seasons.map(s=><option key={s}>{s}</option>)}</select></label>}
          {!state.management&&state.stage!=='architecture'&&<div className="an-clock" ref={clockHost}/>}
          {!state.management&&state.stage!=='architecture'&&state.stage!=='cabin'&&<div className="an-plan"><button data-bill onClick={()=>world.openBill()} aria-label="Sổ chi tiêu của tôi">₫</button></div>}
          <div className="an-toolgroup"><TourMusicButton/>
          <button type="button" title={t('Đồ họa')} aria-label={t('Đồ họa')} aria-expanded={menu === 'graphics'} onClick={() => setMenu(menu === 'graphics' ? null : 'graphics')}><Settings2 size={16} /></button>
          <button type="button" title={t('Đặt lại trải nghiệm')} aria-label={t('Đặt lại trải nghiệm')} onClick={reset}><RotateCcw size={16} /></button>
          <button type="button" title={t(full || expanded ? 'Thoát toàn màn hình' : 'Toàn màn hình')} aria-label={t(full || expanded ? 'Thoát toàn màn hình' : 'Toàn màn hình')} onClick={() => void fullscreen()}>
            {full || expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button type="button" title={t('Trợ giúp')} aria-label={t('Trợ giúp')} aria-expanded={menu === 'help'} onClick={() => setMenu(menu === 'help' ? null : 'help')}><CircleHelp size={17} /></button></div>
        </div>
        {(full||expanded)&&<button className="sim-fold" onClick={()=>{fold(!folded);setMenu(null);}} aria-label={folded?'Mở công cụ':'Thu gọn công cụ'}>{folded?'⌃':'⌄'}</button>}
        {menu && menu!=='stays' && <div className="sim-options"  aria-label={t(menu==='flight'?'Flycam':menu === 'camera' ? 'Chọn góc nhìn' : menu === 'graphics' ? 'Chất lượng đồ họa' : menu === 'objects' ? 'Điểm tương tác' : menu === 'lights' ? 'Ánh sáng' : menu === 'modes' ? 'Chế độ trải nghiệm' : 'Cách điều khiển')}>
          {menu==='plan'&&<NavigationMap mapFloor={state.observation?.floor||undefined} world={world} state={state} close={()=>{setMenu(null);focusCanvas()}}/>}
          {menu === 'modes' && <>
            <button className="sim-mode-card" type="button" aria-pressed={role==="management"} data-mode-choice="management" onClick={()=>void beginMode('management')}>
              <strong>{t('Trải nghiệm Giám đốc')}</strong><small>Phòng họp · Khách sạn Aurelia Grand Saigon</small>
            </button>
            <button className="sim-mode-card" type="button" aria-pressed={role==="guest"} data-mode-choice="guest" onClick={()=>void beginMode('guest')}>
              <strong>{t('Trải nghiệm Khách lưu trú')}</strong>
            </button>
            <button className="sim-mode-card" type="button" aria-pressed={tour} data-mode-choice="tour" onClick={()=>void beginMode('tour')}>
              <strong>{en?'Tour':'Tham quan'}</strong><small>{en?'Architecture · Floor views':'Kiến trúc · Quan sát từng tầng'}</small>
            </button>
            <button type="button" onClick={()=>{setMenu(null);if(intro)void beginMode(role);else focusCanvas()}}>{t('Tiếp tục')}</button>
          </>}
          {menu === 'camera' && views.filter(([n]) => !destinations.some(([id])=>id===n)&&(state.stage !== 'architecture' || !['floor','follow','pov'].includes(n))).map(([id, name]) =>
            <button key={id} type="button" data-camera-choice={id} aria-pressed={state.camera === id} onClick={() => setView(id)}>{id==='overview'?(tour?(en?'City overview · Space':'Toàn cảnh thành phố · Space'):'Fly Cam · Toàn cảnh'):t(name)}</button>)}
          {menu==='camera'&&!intro&&<button type="button" data-city-plan aria-pressed={place==='land'&&!state.section}
            onClick={()=>setView('land')}>{en?'Urban planning':'Quy hoạch đô thị'}</button>}
          {menu==='camera'&&tour&&staffDestinations.map(f=><button type="button" key={f} data-inspect={physicalFloor[f]}
            aria-pressed={state.observation?.floor===f} onClick={()=>inspect(f)}>
            {f===5?'RF':'T'+physicalFloor[f]} · {t(level(f).name)}
          </button>)}
          {menu === 'camera' && <button type="button" onClick={() => { setMenu(null);world.observe();world.resetCamera();focusCanvas(); }}>{t('Khôi phục camera')} <kbd>R</kbd></button>}
          {menu === 'objects' && spots(state).map((spot) => <button type="button" key={spot.id} data-target={spot.id}
            onClick={() => { setMenu(null); focusCanvas(); world.selectHotspot(spot.id,!!state.management); }}>{t(spot.label)}</button>)}
          {menu==='objects'&&world.canCrossEntrance()&&
            <button type="button" data-cross-entrance onClick={()=>{fly(undefined);setMenu(null);focusCanvas();world.crossEntrance();}}>
              {state.returnStage?(en?'Back to the lobby':'Vào lại sảnh'):(en?'Go outside':'Ra sân đón')}
            </button>}
          {menu==='objects'&&state.stage==='arrival'&&(state.returnStage||(!state.greeting&&!state.entrance))&&!state.panel&&!state.observation&&
            <button type="button" data-garden-walk onClick={()=>{fly(undefined);setMenu(null);focusCanvas();world.visitGarden();}}>
              {en?'Garden promenade':'Lối dạo sân vườn'}
            </button>}
          {menu==='objects'&&state.stage==='arrival'&&!state.management&&!state.panel&&!state.observation&&
            <button type="button" onClick={()=>{setMenu(null);setPrivateCar(true);fly(undefined);world.view('follow');world.walk([-14,23.35]);focusCanvas();}}>
              {en?'Private car · Security lodge':'Xe riêng · Đến bốt bảo vệ'}
            </button>}
          {menu==='graphics'&&<button type="button" onClick={()=>setMenu('lights')}>{t('Ánh sáng')} · {t(lighting[preset].label)}</button>}
          {menu === 'lights' && lights.map((id) => <button type="button" key={id} data-light-choice={id} aria-pressed={preset === id}
            onClick={() => { world.seekScene();setPreset(id); setMenu(null); }}>{lighting[id].time} · {t(lighting[id].label)}</button>)}
          {menu==='flight'&&<>
            {flightViews.map(([id,vi,english])=><button key={id} data-flight={id} aria-pressed={flight===id} onClick={()=>{
              world.keys.clear();world.stopTrip();fly(id);setMenu(null);if(tour)focusCanvas();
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
          {menu==='help'&&tour&&<p>{en?
            'Click the scene. Drag left to orbit. Drag right, middle or Shift + left to pan. Scroll to zoom. WASD or arrows move, Q / E lower or raise, Shift speeds up. Space frames the city.':
            'Bấm vào cảnh. Kéo trái để xoay, kéo phải, giữa hoặc Shift + trái để trượt. Cuộn để thu phóng. WASD hoặc mũi tên di chuyển, Q / E hạ / nâng, Shift tăng tốc. Space xem toàn cảnh thành phố.'}</p>}
          {menu === 'help' && !tour && <p>{t('Bấm sàn để đi, bấm vật thể để tương tác. Kéo để xoay, cuộn hoặc chụm ngón để thu phóng. WASD hoặc phím mũi tên để đi, E tương tác, V đổi góc nhìn, R khôi phục camera, Esc hủy.')}</p>}
        </div>}
        {state.management && <Suspense fallback={null}>
          {executiveVersion==='free'?
            <ExecutiveWorkspace key={managementRun} {...{state,world,focusCanvas,reset,setPreset,setSeason}} hidden={!active||Boolean(menu)}/>:
          executiveVersion==='simulation'?
            <SimulationPanel key={managementRun} {...{state,world,focusCanvas,setPreset}} hidden={Boolean(menu)}/>:
            <Management key={managementRun} {...{state,world,focusCanvas,setPreset}} hidden={Boolean(menu)}/>}
        </Suspense>}
        {operation && !menu && !state.panel && <aside className="sim-mission" aria-label={t('Nhiệm vụ hiện tại')}>
          <strong>{operation.scenario.id} · {t(operation.scenario.title)}</strong>
          {operation.status === 'complete' ? <>
            <p>{t(operation.scenario.completion)}</p>{operation.outcome && <p>{t(operation.outcome)}</p>}
            <button type="button" data-repeat-simulation onClick={() => {
              world.startOperations(simulation.newOperations(operation.mode,operation.role,operation.scenario.id));
            }}>{t('Chạy lại kịch bản')}</button>
          </> : <>
            <p>{operation.index + 1}/{operation.scenario.steps.length} · {step && t(step.task)}</p>
            {stop && <small>{t(level(stations[stop].floor).name)}</small>}
            <button type="button" data-operation-go disabled={operation.status === 'playing' || !stop || !['idle','ready'].includes(state.lift.phase)}
              onClick={() => { focusCanvas(); world.goToOperation(); }}>{t(operation.status === 'playing' ? 'Đang thực hiện' : 'Đến vị trí nhiệm vụ')}</button>
          </>}
        </aside>}
        {flight&&mayFly&&!menu&&<div className="sim-actions"><button data-land onClick={()=>{fly(undefined);focusCanvas();}}>{en?'Exit Flycam':'Thoát Flycam'}</button></div>}
        {!world.tour&&!flight&&!menu && !state.panel && <div className="sim-actions">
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
        {!world.tour&&state.lift.phase === 'travel' && <p className="sim-elevator-status" role="status">{t('Thang máy · Tầng')} {physicalFloor[state.lift.displayed]} → {state.lift.to&&physicalFloor[state.lift.to]}</p>}
        {!world.tour&&state.stage === 'roof' && state.teaSeated && state.teaOrder && !state.panel &&
          <p className="sim-elevator-status" role="status" aria-label={t('Tiến độ phục vụ trà')}>
            {t({ preparing: 'Đang chuẩn bị trà và bánh…', serving: 'Nhân viên đang mang khay đến bàn…',
              pouring: 'Nhân viên đang rót trà…', served: 'Trà đã được phục vụ.' }[state.teaOrder.phase])}
          </p>}
      </div>
    </div>
  </section></TourMusicProvider>;
}

