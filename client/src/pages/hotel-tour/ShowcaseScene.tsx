import {AmbientBarks} from './AmbientBarks';
import {HotelSchedule} from './HotelSchedule';
import {FreezeContext,PeopleLayer} from './Shapes';
import {Flight,type FlightView} from './Flight';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isolateGeneration, releaseRenderer } from './releaseRenderer';
import type { RootState } from '@react-three/fiber';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ACESFilmicToneMapping, Color, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import CameraRig from './CameraRig';
import {level} from './building';
import {isCityCamera} from './transit';
import { UrbanOperations } from './UrbanOperations';
import { WeatherScene } from './WeatherScene';
import type {DirectionalLight} from 'three';
import { City } from './City';
import { Garden } from './Garden';
import {PoolDeck} from './PoolDeck';
import {Amenities} from './Amenities';
import { Exterior } from './Exterior';
import { lighting, type Lighting, type Quality } from './showcaseState';
import type { Journey, Snapshot } from './journey';
import { useLandingLanguage } from '../../i18n/LandingLanguageContext';
import { celestialDirection, SkyDome } from './Environment';

const HotelInterior = lazy(() => import('./HotelScene'));

import {TourTerminals} from './Neighbourhood';
import {tourLens} from './tourCamera';
function Studio({ world, preset, shadow, low, active, tour }: { tour:boolean; world:Journey; preset: Lighting; shadow: number; low: boolean; active:boolean }) {
  const key=useRef<DirectionalLight>(null);
  const weather=world.weather;
  useFrame(({gl},dt)=>{
    if(!active||document.hidden||gl.getContext().isContextLost())return;

    const paused=world.paused||world.tour?.paused||world.tour?.done;
    const speed=paused?0:world.visitRate;
    world.advancePreview(dt,speed);
    const minute=world.readPreview()??world.timelineMinute??(world.estate?world.venueMinute:style.hour*60);
    world.festival.tickScene(minute,world.readPreview()!==undefined,Math.min(.25,dt)*speed);
    weather.step(dt,speed,minute,world.expansion.plots);
    const calendar=world.cityCalendar;
    world.city.step(dt,speed,minute,calendar?.session??'tour',calendar?.day??0,!!calendar);
    if(key.current){
      key.current.intensity=style.key*(1+weather.sunlight*.32-weather.snow*.19);
      key.current.shadow.radius=3-weather.sunlight*2.25;
    }
  },-.55);
  const style = lighting[preset];
  const sun = celestialDirection(style.hour);
  const renderer = useThree((s) => s.gl), scene = useThree((s) => s.scene), invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (low) return;
    const lab = new RoomEnvironment(), generator = new PMREMGenerator(renderer);
    const map = generator.fromScene(lab, .038);
    scene.environment = map.texture;
    scene.environmentIntensity = .24;
    lab.dispose(); generator.dispose(); invalidate();
    return () => { scene.environment = null; map.dispose(); };
  }, [invalidate, low, renderer, scene]);
  return <>
    <SkyDome weather={weather} preset={preset} low={low} />
    {!tour&&<fog attach="fog" args={[style.horizon,320,14200]} />}
    <hemisphereLight color={style.sky} groundColor={style.bounce} intensity={style.ambient} />
    <directionalLight ref={key} color={style.sun} position={sun.direction.clone().multiplyScalar(47).toArray()} intensity={style.key}
      castShadow={shadow > 0} shadow-mapSize-width={Math.max(256, shadow)} shadow-mapSize-height={Math.max(256, shadow)}
      shadow-camera-left={-24} shadow-camera-right={24} shadow-camera-top={24} shadow-camera-bottom={-24}
      shadow-camera-far={106} shadow-normalBias={.031} shadow-bias={-.00015} shadow-radius={3} />
    <directionalLight color="#b6d5ed" position={[16, 21, -28]} intensity={style.fill} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2, 0]} receiveShadow>
      <planeGeometry args={[20800, 20800]} />
      <meshStandardMaterial color={style.hour>=19?'#32483f':'#739065'} roughness={.92} />
    </mesh>
  </>;
}

function Runtime({ active, animated, world, quality, downgrade, onContext }: {
  active: boolean; animated: boolean; world: Journey; quality: Quality;
  downgrade: () => void; onContext: (lost: boolean) => void;
}) {
  const gl = useThree((s) => s.gl), invalidate = useThree((s) => s.invalidate);
  const { t } = useLandingLanguage();
  const accessibleName = t('Sa bàn Aurelia Grand Saigon. Bấm mặt sàn, dùng WASD để di chuyển hoặc E để tương tác với vật ở gần.');
  useEffect(() => { gl.domElement.setAttribute('aria-label', accessibleName); }, [accessibleName, gl]);
  const touched=useRef(performance.now()),timer=useRef(0);
  useEffect(()=>{
    const resume=()=>{
      touched.current=performance.now();
      clearTimeout(timer.current); timer.current=0;
      if(active&&!document.hidden)invalidate();
    };
    const events=['keydown','wheel','pointermove','pointerdown','visibilitychange'];
    events.forEach(type=>document.addEventListener(type,resume,{passive:true}));
    return ()=>{events.forEach(type=>document.removeEventListener(type,resume));clearTimeout(timer.current); timer.current=0};
  },[invalidate,active]);
  const time = useRef({ seconds: 0, frames: 0, slow: 0 });
  useEffect(() => {
    const canvas = gl.domElement;
    // Deliberate GPU teardown can dispatch a late event before R3F cleans up the
    // previous root. Only the mounted canvas may change the recovery UI.
    const lost = (event: Event) => {
      if (!canvas.isConnected) return;
      event.preventDefault(); world.festival.stop();world.weather.reset();world.city.releaseScene(); world.stopTour(); world.keys.clear(); downgrade(); onContext(true);
    };
    const restored = () => {
      if (!canvas.isConnected) return;
      world.weather.reset();world.city.releaseScene(); gl.resetState();
      onContext(false); invalidate();
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
    };
  }, [gl, invalidate, onContext, world]);
  useEffect(() => { if (active) invalidate(); }, [active, animated, invalidate]);
  useFrame(({camera}, delta) => {
    if (!active || document.hidden) return;
    if (animated || world.advanceBusiness) world.update(delta);
    if(animated&&!world.tour&&performance.now()-touched.current>20000&&world.actor.speed<.02&&world.get().stage!=='cabin'){
      if(!timer.current)timer.current=window.setTimeout(()=>{timer.current=0;if(!document.hidden)invalidate()},84);
      return;
    }
    if (animated || world.advanceBusiness || gl.info.render.calls === 0) invalidate();
    const { dataset } = gl.domElement;
    if(dataset.projection!==camera.type)dataset.projection=camera.type;
    const calls = String(gl.info.render.calls);
    if ((!dataset.drawCalls||time.current.frames%15===0)&&(dataset.drawCalls !== calls||dataset.triangles!==String(gl.info.render.triangles))) {
      dataset.drawCalls = calls; dataset.triangles = String(gl.info.render.triangles);
    }
    if (!animated || delta > 1 || delta <= 0) return;
    const sample = time.current;
    sample.frames++; sample.seconds += delta;
    if (sample.seconds < 2.4) return;
    const fps = Math.round(sample.frames / sample.seconds);
    if(dataset.renderFps!==String(fps))dataset.renderFps = String(fps);
    sample.slow = fps < 30 ? sample.slow + 1 : 0;
    sample.frames = 0; sample.seconds = 0;
    if (sample.slow >= 2 && quality === 'auto') downgrade();
  }, -.65);
  return null;
}

import {Festive} from './Christmas';
import {ExteriorPlaza} from './ExteriorPlaza';
import {SeasonScope} from './SetPieces';
import {SeasonalWildlife} from './SeasonalWildlife';
import {ElevatorShaft} from './ElevatorShaft';
import {staffDestinations} from './executiveLayout';
import {OperationsScene,resolveView} from './OperationsScene';
import {WeddingLane} from './WeddingLane';
import {Curbside,Dialogue} from './commerce/ArrivalActivity';
import {Site,ExteriorBoundary} from './Site';
export default function ShowcaseScene({ world, state, preset, quality, active, engaged, onContext, flight, layers, tour, inputBlocked }: {
  tour:boolean;inputBlocked:boolean;
  flight?:FlightView;layers:{vehicles:boolean;people:boolean;shadows:boolean};
  world: Journey; state: Snapshot; preset: Lighting; quality: Quality; active: boolean; engaged: boolean; onContext: (lost: boolean) => void;
}) {
  const resources = useRef<Pick<RootState,'gl'|'scene'> | null>(null);
  useLayoutEffect(() => () => {
    const root = resources.current;
    world.weather.reset();world.city.releaseScene();
    if (root) releaseRenderer(root.scene, root.gl);
  }, []);
  const [slow, setSlow] = useState(() => (navigator.hardwareConcurrency || 4) <= 4 ||
    ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || matchMedia('(max-width: 650px)').matches);
  const low = quality === 'low' || quality === 'auto' && slow;
  const guests = state.stage !== 'architecture';
  const fullModel = isCityCamera(state.camera) || !!flight || ['overview','flythrough','exterior','cutaway'].includes(state.camera);
  const roofPreview = state.camera === 'rooftop';
  const streetWalk = !flight && state.stage==='arrival' && state.camera==='exterior';
  const view=state.observation;
  const section=state.camera==='panorama'&&state.section==='cut'&&!view&&!flight;
  const renderGuest = section || !!view || streetWalk || !fullModel && (guests || roofPreview);
  const selected=section?0:view?resolveView(world.work,view).floor:state.floor;
  const floors=roofPreview?[5 as const]:selected?[...new Set([state.floor,selected])]:staffDestinations;
  // Keep the very same facade, grounds and car through both sides of the door.
  const frontage = !section&&renderGuest && !roofPreview && state.floor===1 && state.stage!=='cabin' &&
    (!view||!!view.local&&state.stage==='arrival') && state.camera!=='floor';
  const showExterior = !renderGuest || frontage;
  const style = lighting[preset];
  const fade = layers.shadows && !low && !renderGuest ? quality === 'high' ? 1280 : 768 : 0;
  const animateExterior = showExterior && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const streets=section||(!!view||showExterior||roofPreview||state.floor!==1&&state.stage!=='cabin');
  return <Canvas camera={{ position: [29,22,43], fov: 41, near: .08, far: 22200 }}
    gl={{ alpha: false, antialias: !low, powerPreference: 'high-performance' }} shadows={fade > 0}
    dpr={Math.min(window.devicePixelRatio, 1.5, low ? (view||flight||state.section ? 1 : state.surface && state.management ? .55 : .75) : quality === 'high'||view||flight ? 1.5 : 1.1)}
    frameloop={active ? 'demand' : 'never'}
    onCreated={({ gl, scene }) => {
      isolateGeneration(gl);
      resources.current = {gl, scene};
      gl.setPixelRatio(Math.min(window.devicePixelRatio,1.5,gl.getPixelRatio()));
      gl.toneMapping = ACESFilmicToneMapping;
      gl.setClearColor(new Color('#0f172a'));
      gl.domElement.tabIndex = 0;
    }}>
    {tour&&<fog attach="fog" args={[style.horizon,tourLens.fogStart,tourLens.fogEnd]}/>}
    <HotelSchedule world={world} tour={tour}>
    <Site section={section} localCut={state.section==='cut'&&['hospital','police','market','airport','marina','coach','rail','rooftop'].includes(state.camera)}><SeasonScope.Provider value={world.season}><Festive.Provider value={world.season==='Đông'}>
    {(section||showExterior||view&&(!selected||selected===1))&&<>
      <ExteriorBoundary name="ExteriorPlaza"><ExteriorPlaza world={world} vehicles={layers.vehicles}/></ExteriorBoundary>
      <ExteriorBoundary name="SeasonalWildlife"><SeasonalWildlife season={world.season}/></ExteriorBoundary>
    </>}
    {!renderGuest&&[true,false].map(staff=><ElevatorShaft key={String(staff)} world={world} staff={staff} model/>)}
    <Studio world={world} tour={tour} active={active} preset={preset} shadow={fade} low={low} />
    {streets&&<ExteriorBoundary name="Weather"><WeatherScene weather={world.weather} low={low} people={layers.people}/></ExteriorBoundary>}

    {streets&&<ExteriorBoundary name="Urban operations"><UrbanOperations world={world} section={section} people={layers.people}/></ExteriorBoundary>}
    {tour&&streets&&!flight&&!view&&<ExteriorBoundary name="Terminal exteriors"><TourTerminals selected={state.camera}/></ExteriorBoundary>}
    {streets&&<ExteriorBoundary name="City"><City landView={state.camera==='land'&&!flight&&!view?(state.section==='cut'?'office':'map'):undefined} preset={preset} low={low} world={world} vehicles={layers.vehicles}/></ExteriorBoundary>}
    {streets&&<ExteriorBoundary name="Garden"><Garden world={world} preset={preset} low={low} forecourt={section||!!view||showExterior}
      trackGuest={streetWalk||frontage&&!view&&state.camera==='follow'}/></ExteriorBoundary>}
    {active&&state.stage!=='architecture'||active&&tour?<AmbientBarks key={[state.stage,state.camera,state.management,state.observation?.floor,world.season].join('/')} world={world}/>:null}
    <Runtime {...{ active, world, quality, onContext }} animated={!!world.tour || !!flight || !!state.observation || state.camera === 'flythrough' || renderGuest || animateExterior} downgrade={() => setSlow(true)} />
    <PeopleLayer.Provider value={layers.people}>
    <FreezeContext.Provider value={world.paused}>
    {(showExterior||renderGuest&&!roofPreview&&(!selected||selected===1))&&<ExteriorBoundary name="WeddingLane"><WeddingLane world={world}/></ExteriorBoundary>}
    {!world.tour&&guests&&(showExterior||section)&&layers.people&&<Curbside world={world} showWalkers={section||!renderGuest}/>}
    {state.management&&<Dialogue world={world} active={active} floor={selected}/>}
    {view?<OperationsScene world={world} view={view} tour={tour} enabled={active&&!inputBlocked}/>:flight?<Flight view={flight} tour={tour} enabled={active&&!inputBlocked}/>:<CameraRig {...{ world, state, active, engaged, tour, inputBlocked }} />}
    {roofPreview&&<Exterior season={world.season} view="overview" quality="low" below={5} amber={style.amber} vehicles={layers.vehicles}/>}
    {view&&!showExterior&&<Exterior season={world.season} view="overview" quality="low" below={selected||1} amber={style.amber} vehicles={layers.vehicles}/>}
    {showExterior && <Exterior season={world.season} view={!flight&&!view&&state.camera === 'cutaway' ? 'cutaway' : 'overview'} quality={low ? 'low' : 'high'} amber={style.amber} movable={frontage} vehicles={layers.vehicles}/>}

    {showExterior&&state.camera!=='cutaway'&&<group position={[0,level(5).elevation,0]}>
      <PoolDeck world={world} winter={world.season==='Đông'} overview/>
      <Amenities floor={5} winter={world.season==='Đông'} cut={false}/>
    </group>}
    <group name="hotel-interiors">
    <Suspense fallback={section?<Exterior season={world.season} view="overview" quality="low" amber={style.amber} vehicles={false}/>:null}>
    {renderGuest && floors.map(f=>{
      const remote=section||roofPreview||f!==state.floor;
      const data:Snapshot=section?{...state,floor:f,stage:f===5?'roof':'lobby',roomId:undefined,suiteId:undefined,management:true,observation:{floor:f,labels:false}}:remote?{...state,floor:f,stage:f===5?'roof':'lobby',roomId:undefined,suiteId:undefined}:state;
      return <group key={f} name={'floor/'+f} userData={{wallSection:f!==5}} visible={roofPreview||!selected||selected===f} >
        {[true,false].map(staff=><ElevatorShaft key={String(staff)} world={world} staff={staff} floor={f} travel={state.stage==='cabin'}/>)}
        <HotelInterior world={world} state={data} low={low||section} roofPreview={roofPreview} remote={remote} visibleFloor={roofPreview||!selected||selected===f} frontage={frontage&&!remote}/>
      </group>;
    })}
    </Suspense>
    </group>
    </FreezeContext.Provider>
    </PeopleLayer.Provider>
    </Festive.Provider></SeasonScope.Provider></Site>
    </HotelSchedule>
  </Canvas>;
}

