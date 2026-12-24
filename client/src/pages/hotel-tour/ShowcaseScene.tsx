import {FreezeContext,PeopleLayer} from './Shapes';
import {Flight,type FlightView} from './Flight';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { ACESFilmicToneMapping, Color, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import CameraRig from './CameraRig';
import { ArrivalCar } from './ArrivalCar';
import { City } from './City';
import { Garden } from './Garden';
import { Exterior } from './Exterior';
import { lighting, type Lighting, type Quality } from './showcaseState';
import type { Journey, Snapshot } from './journey';
import { useLandingLanguage } from '../../i18n/LandingLanguageContext';
import { celestialDirection, SkyDome } from './Environment';

const HotelInterior = lazy(() => import('./HotelScene'));

function Studio({ preset, shadow, low }: { preset: Lighting; shadow: number; low: boolean }) {
  const style = lighting[preset];
  const sun = celestialDirection(style.hour);
  const renderer = useThree((s) => s.gl), scene = useThree((s) => s.scene), invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (low) return;
    const lab = new RoomEnvironment(), generator = new PMREMGenerator(renderer);
    const map = generator.fromScene(lab, .075);
    scene.environment = map.texture;
    scene.environmentIntensity = .24;
    lab.dispose(); generator.dispose(); invalidate();
    return () => { scene.environment = null; map.dispose(); };
  }, [invalidate, low, renderer, scene]);
  return <>
    <SkyDome preset={preset} low={low} />
    <fog attach="fog" args={[style.horizon, 180, 10600]} />
    <hemisphereLight color={style.sky} groundColor={style.bounce} intensity={style.ambient} />
    <directionalLight color={style.sun} position={sun.direction.clone().multiplyScalar(47).toArray()} intensity={style.key}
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
  const time = useRef({ seconds: 0, frames: 0, slow: 0 });
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => { event.preventDefault(); world.keys.clear(); onContext(true); };
    const restored = () => { onContext(false); invalidate(); };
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
    if (animated) world.update(delta);
    if (animated || gl.info.render.calls === 0) invalidate();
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

function EntranceInvitation({ world }: { world: Journey }) {
  function activate(event: ThreeEvent<MouseEvent>) {
    if (event.delta <= 7) { event.stopPropagation(); world.interact('entry'); }
  }
  return <>
    <mesh position={[0, 1.83, 8.0]} onClick={activate}>
      <boxGeometry args={[4.77, 2.59, 1.65]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  </>;
}
import {staffDestinations} from './executiveLayout';
import {OperationsScene,resolveView,displayOffset} from './OperationsScene';
import {Dialogue} from './commerce/ArrivalActivity';
export default function ShowcaseScene({ world, state, preset, quality, active, engaged, onContext, flight, layers }: {
  flight?:FlightView;layers:{vehicles:boolean;people:boolean;shadows:boolean};
  world: Journey; state: Snapshot; preset: Lighting; quality: Quality; active: boolean; engaged: boolean; onContext: (lost: boolean) => void;
}) {
  const [slow, setSlow] = useState(() => (navigator.hardwareConcurrency || 4) <= 4 || matchMedia('(max-width: 650px)').matches);
  const low = quality === 'low' || quality === 'auto' && slow;
  const guests = state.stage !== 'architecture';
  const fullModel = !!flight || ['overview','flythrough','exterior','cutaway'].includes(state.camera);
  const roofPreview = state.camera === 'rooftop';
  const streetWalk = !flight && state.stage==='arrival' && state.camera==='exterior';
  const view=state.observation;
  const renderGuest = !view?.full && (!!view || streetWalk || !fullModel && (guests || roofPreview));
  const selected=view?resolveView(world.work,view).floor:state.floor;
  const floors=selected?[...new Set([state.floor,selected])]:staffDestinations;
  // Keep the very same facade, grounds and car through both sides of the door.
  const frontage = renderGuest && !roofPreview && state.floor===1 && state.stage!=='cabin' &&
    (!view||!!view.local&&state.stage==='arrival') && state.camera!=='floor';
  const showExterior = !renderGuest || frontage;
  const style = lighting[preset];
  const fade = layers.shadows && !low && !renderGuest ? quality === 'high' ? 1280 : 768 : 0;
  const animateExterior = engaged && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const streets=!!view||showExterior||roofPreview||state.floor!==1&&state.stage!=='cabin';
  return <Canvas camera={{ position: [29,22,43], fov: 41, near: .08, far: 16500 }}
    gl={{ alpha: false, antialias: true, powerPreference: 'high-performance' }} shadows={fade > 0}
    dpr={low ? (view||flight ? 1 : state.surface && state.management ? .55 : .75) : [1, quality === 'high'||view||flight ? 1.5 : 1.1]} frameloop={active ? 'demand' : 'never'}
    onCreated={({ gl }) => {
      gl.toneMapping = ACESFilmicToneMapping;
      gl.setClearColor(new Color('#0f172a'));
      gl.domElement.tabIndex = 0;
    }}>
    <Studio preset={preset} shadow={fade} low={low} />
    {showExterior&&<group visible={layers.vehicles}><ArrivalCar world={world}/></group>}
    {streets&&<City preset={preset} low={low} world={world} vehicles={layers.vehicles}/>}
    {streets&&<Garden world={world} preset={preset} low={low} forecourt={!!view||showExterior}
      trackGuest={streetWalk||frontage&&!view&&state.camera==='follow'}/>}
    <Runtime {...{ active, world, quality, onContext }} animated={!!flight || !!state.observation || state.camera === 'flythrough' || renderGuest || animateExterior} downgrade={() => setSlow(true)} />
    <PeopleLayer.Provider value={layers.people}>
    <FreezeContext.Provider value={world.paused}>
    {state.management&&<Dialogue world={world} active={active&&!view?.full} floor={selected}/>}
    {view?<OperationsScene world={world} view={view}/>:flight?<Flight view={flight}/>:<CameraRig {...{ world, state, active, engaged }} />}
    {view&&!showExterior&&<Exterior view="overview" quality="low" below={selected?selected:1} amber={style.amber} vehicles={layers.vehicles}/>}
    {showExterior && <Exterior view={!flight&&!view&&state.camera === 'cutaway' ? 'cutaway' : 'overview'} quality={low ? 'low' : 'high'} amber={style.amber} movable={frontage} vehicles={layers.vehicles}/>}
    {!flight && !guests && !['rooftop','floor','cutaway'].includes(state.camera) && <EntranceInvitation world={world} />}
    {renderGuest && floors.map(f=>{
      const remote=f!==state.floor;
      const data:Snapshot=remote?{...state,floor:f,stage:f===5?'roof':'lobby',roomId:undefined,suiteId:undefined}:state;
      return <group key={f} name={'floor/'+f} visible={!selected||selected===f} position={displayOffset(f,!selected&&!view?.full)}>
        <Suspense fallback={null}><HotelInterior world={world} state={data} low={low} roofPreview={roofPreview} remote={remote} visibleFloor={!selected||selected===f} frontage={frontage&&!remote}/></Suspense>
      </group>;
    })}
    </FreezeContext.Provider>
    </PeopleLayer.Provider>
  </Canvas>;
}

