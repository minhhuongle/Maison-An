import {DutyRoster} from './HotelRoster';
import {useHotelShift} from './HotelSchedule';
import {SITE_SCALE,terraceFront,PLAN_BOUNDS} from './building';
import { useContext, lazy, Suspense, useMemo, useRef } from 'react';
import { useEffect, useState } from 'react';
import { Html, Line } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { MathUtils, Vector3, type Group } from 'three';
import { level, roomLevel, storyBuilding as building, type Floor, type XYZ } from './building';
import {serviceLines} from './management/simulation/staffLine';
import { apronEdge, gardenLawn, promenade } from './gardenLayout';
import { ServiceOffice } from './ServiceOffice';
import {paRooms} from './pa01';
import {RoomGallery} from './RoomGallery';
import {GuestFloor} from './GuestFloor';
import {BanquetService} from './BanquetService';
import {VisitActors} from './commerce/ArrivalActivity';
import {guests} from './commerce/arrivals';
import {counter} from './commerce/store';
import {useSyncExternalStore} from 'react';
import { ArrivalDoor, Corridor, ElevatorCabin, Landing, Lobby, Label } from './BuildingInterior';
import InteractionPanel from './InteractionPanel';
import { currentStation, mayUse, spots, type Journey, type Snapshot, type Spot } from './journey';
import { guestScale } from './animation';
import { stations } from './operationsLayout';
import { Chibi, WheelDrive, Orb, SoftBox as Box, Tube, type StaffLook } from './Shapes';
import { LandingLanguageScope, useLandingLanguage } from '../../i18n/LandingLanguageContext';

const Suite = lazy(() => import('./Suite'));
const Rooftop = lazy(() => import('./Rooftop'));
const BackOffice = lazy(() => import('./BackOffice'));
const ManagerBody = lazy(() => import('./management/ManagerBody'));
import {stairAt} from './coreLayout';
import {Amenities} from './Amenities';
import {CoreShell} from './CoreShell';
import {MascotDieu} from './MascotDieu';
import {WeddingCenter} from './WeddingCenter';
import {Interiors} from './Interiors';
const roomZone = (state: Snapshot) => level(state.floor).kind==='room';
const StaffElevator = lazy(() => import('./StaffElevator'));
const ExecutiveFloor = lazy(() => import('./management/ExecutiveFloor'));
const roof = building.rooftop;
const { lift, reception } = building;

function Cart({ house = false }: { house?: boolean }) {
  const distance=useContext(WheelDrive);
  const wheels=useRef<Group>(null);
  useFrame(()=>{
    if(wheels.current&&distance)for(const wheel of wheels.current.children)wheel.rotation.x=distance.distance/.088;
  });
  const trim = house ? '#8daaa6' : '#b58f57';
  return <group position={[0, 0, .83]}>
    <Box at={[0, .23, 0]} size={[.82, .113, .67]} color={trim} />
    <group ref={wheels}>{[-.3, .3].flatMap(x=>[-.24,.24].map(z=>
      <group key={x+'/'+z} position={[x,.088,z]}>
        <Tube at={[0,0,0]} size={[.176,.073,.176]} color="#343b42" rotation={[0,0,Math.PI/2]}/>
        <Box at={[Math.sign(x)*.039,0,0]} size={[.012,.112,.025]} color={trim}/>
      </group>))}</group>
    {[-.33, .33].map((x) => <Tube key={x} at={[x, .66, -.257]} size={[.057, .92, .057]} color={trim} />)}
    <Box at={[0, 1.1, -.257]} size={[.72, .07, .069]} color={trim} />
    {house ? <>
      <Box at={[0, .527, 0]} size={[.69, .47, .57]} color="#8fa3a0" />
      {[.802, .895, .985].map((y) => <Box key={y} at={[.03, y, .008]} size={[.57, .08, .42]} color="#fbefda" />)}
    </> : <>
      <Box at={[-.17, .517, .031]} size={[.395, .47, .31]} color="#795b55" />
      <Box at={[.2, .449, .01]} size={[.294, .32, .436]} color="#475c69" />
      <Box at={[-.17, .765, .035]} size={[.148, .065, .081]} color={trim} />
    </>}
  </group>;
}
function Avatar({ world, state }: { world: Journey; state: Snapshot }) {
  const guest = useRef<Group>(null);
  useFrame(({ camera }, delta) => {
    const actor = world.actor;
    if (!guest.current) return;
    const [x,z] = actor.at;
    guest.current.position.set(x, actor.y, z);
    // The suite door can push the follow camera right against the visitor's
    // head. Keep the collision, cull the avatar until the boom clears the door.
    const closeFollow=state.stage==='suite'&&state.camera==='follow'&&state.panel!=='wardrobe';
    const clearance=closeFollow?(guest.current.visible?1.48:1.62):.53;
    guest.current.visible = (state.panel === 'wardrobe' || state.camera !== 'pov' && state.camera !== 'closeup') &&
      Math.hypot(camera.position.x - x, camera.position.z - z) > clearance;
    const spin = Math.atan2(Math.sin(actor.heading - guest.current.rotation.y), Math.cos(actor.heading - guest.current.rotation.y));
    guest.current.rotation.y += spin * Math.min(1, delta * 12);
  });
  const roles: Partial<Record<NonNullable<Snapshot['operations']>['role'], StaffLook>> = {
    receptionist:'desk',bellboy:'bell',housekeeper:'house',bartender:'bartender',attendant:'attendant',lifeguard:'lifeguard',
    technician:'technician',security:'security',manager:'manager',
  };
  return <group ref={guest} name="tour-visitor" visible={!(state.camera === 'pov' || state.camera === 'closeup')}
    position={[world.actor.at[0], world.actor.y, world.actor.at[1]]}>
    <group scale={guestScale}>
      <Chibi styleId={state.management?0:({casual:5,formal:6,resort:2,afternoon:7,bathrobe:0,sleepwear:0,swimwear:0} as Record<string,number>)[state.previewOutfit??state.outfit]??0} luggage={state.stage==="arrival"} role={state.operations ? roles[state.operations.role] ?? 'guest' : 'guest'} animation={world.motion} playbackRate={world.tour?(world.tour.paused||world.tour.done?0:world.visitRate):1} outfit={state.previewOutfit ?? state.outfit} shadow={!state.water && !state.interaction}>
        {state.operations?.role === 'housekeeper' && world.motion().state === 'PUSH_CART' && <Cart house />}
        {state.drink?.phase === 'held' && <group position={[.39, state.pose === 'sip' ? 1.13 : .81, .43]}>
          <Tube at={[0, .07, 0]} size={[.142,.21,.139]} color="#bd8157" />
          <Tube at={[.032, .23, 0]} size={[.017,.17,.017]} color="#f4deb7" rotation={[0,0,-.2]} />
        </group>}
        {state.pose === 'tea-sip' && <group position={[.30, 1.13, .38]}>
          <Tube at={[0, 0, 0]} size={[.14,.096,.14]} color="#fff3da" />
          <Tube at={[0, .056, 0]} size={[.1,.012,.10]} color="#a56827" />
        </group>}
      </Chibi>
    </group>
  </group>;
}
function Bellboy({ world }: { world: Journey }) {
  const person = useRef<Group>(null);
  useFrame(() => {
    const bell = world.bellboy;
    if (person.current) {
      person.current.position.set(bell.at[0], bell.y, bell.at[1]);
      person.current.rotation.y = bell.heading;
    }
  });
  return <group ref={person} scale={.8}><Chibi role="bell" grip="cart" motion={() => world.bellboy.speed > .1}><Cart /></Chibi></group>;
}
function Staff({ role, at, facing = 0, world, panel, floor=1 }: { role: StaffLook; at: XYZ; facing?: number; world: Journey; panel?: Snapshot['panel'];floor?:Floor }) {
  const mobile = useRef<Group>(null);
  useFrame((_,dt) => {
    if(!mobile.current||world.paused)return;
    if(role==='lifeguard'&&world.get().management){
      const t=world.serviceTime;
      const check=world.work?.posts?.find(p=>p.id===Math.floor(t/1440)+'/A65');
      if(check&&check.summary!=='Chờ người thay'&&t%1440<1050)
        mobile.current.rotation.y=MathUtils.damp(mobile.current.rotation.y,-1.1+.47*Math.sin(world.staffSeconds*.57),4,dt);
    }
    const phase = world.get().request?.phase;
    if(role==='desk'){
      const [x,z]=world.actor.at;
      const desired=world.get().panel==='confirmed'||world.get().panel==='reception'?MathUtils.clamp(Math.atan2(x-at[0],z-at[2]),-.72,.72):facing;
      mobile.current.rotation.y=MathUtils.damp(mobile.current.rotation.y,desired,7,dt);
    }
    if (role === 'house' && phase !== undefined) {
      const progress = phase === 3 ? 1 : phase === 2 ? MathUtils.clamp((world.seconds - mobile.current.userData.arrived) * .61, 0, 1) : 0;
      if (phase < 2) mobile.current.userData.arrived = world.seconds;
      if (!Number.isFinite(progress)) return;
      mobile.current.position.set(MathUtils.lerp(at[0], -2.63, progress), at[1], MathUtils.lerp(at[2], 2.57, progress));
      mobile.current.rotation.y = MathUtils.damp(mobile.current.rotation.y,progress > .03 ? Math.PI / 2 : facing,10,dt);
    }
    if (role === 'attendant' && world.get().floor === 5 && world.get().poolItem) {
      const target = world.get().poolItem?.served ? [-10.7,-.97] : [-10.35,-.58];
      mobile.current.position.x = MathUtils.lerp(mobile.current.position.x, target[0], 1-Math.exp(-3.1*dt));
      mobile.current.position.z = MathUtils.lerp(mobile.current.position.z, target[1], 1-Math.exp(-3.1*dt));
      mobile.current.rotation.y = MathUtils.damp(mobile.current.rotation.y,-1.9,10,dt);
    }
  });
  const channel=serviceLines.find(point=>point.role===role&&point.floor===floor);
  const speaks = () => world.get().panel === panel && panel !== undefined||role==='desk'&&world.get().greeting==='reception'||
    !!channel&&world.speechBubble?.id===channel.id;
  return <group name={role==='lifeguard'?'agent/A65':'post/'+role} position={at} rotation={[0, facing, 0]} scale={.84} ref={mobile} userData={{aureliaStaff:floor!==5,role,shiftId:'service',staffId:channel?.id??role+'/'+floor,
      anchorId:'service/'+floor+'/'+role,agent:channel?.agent}}
    onClick={channel&&world.get().observation?event=>{
      if(event.delta>5||!mobile.current)return;
      event.stopPropagation();
      const {x,z}=mobile.current.position;
      world.observe({floor,station:{x,z,floor,label:channel.name},person:channel.id,labels:world.get().observation?.labels});
    }:undefined}>
    {world.get().management&&((role==='bell'||role==='door')&&world.get().greeting==='bow'||role==='desk'&&world.get().greeting==='reception')&&
      <Html center occlude position={[0,2.18,0]} pointerEvents="none" zIndexRange={[14,10]}>
        <span className="staff-greeting" style={{display:'-webkit-box',WebkitBoxOrient:'vertical',WebkitLineClamp:3,overflow:'hidden',width:208,borderRadius:16,padding:'8px 12px',background:'#FAF6F0',color:'#0F172A',font:'600 14px/1.35 system-ui'}}>
          {role!=='desk'?'Em chào '+world.managementGreeting+' ạ!':'Lễ tân chào '+world.managementGreeting+'. Chúc một ngày tốt lành!'}</span>
      </Html>}
    <Chibi role={role} grip={role==='house'?'cart':undefined}
      motion={() => role === 'house' && world.get().request?.phase === 2 ||
        role === 'attendant' && world.get().floor === 5 && world.get().poolItem?.served === false}
      bow={role === 'door'||role==='bell' ? () => world.get().panel === 'doorman'||world.get().greeting==='bow' : undefined}
      gesture={() => role==='desk'&&world.get().management&&['consult','offer','return','release'].includes(counter.read().book?.arrivals?.current?.phase??'')?'speak':
        role==='desk'&&world.get().panel==='confirmed'?'card':role === 'bartender' && world.get().drink?.phase === 'mixing' ? 'mix' :
        role === 'lifeguard' && speaks() ? 'greet' : speaks() ? 'speak' : undefined}>
      {role === 'house' && <Cart house />}
      {role === 'bartender' && world.get().drink?.phase === 'mixing' && <Tube at={[.37,.92,.36]} size={[.13,.29,.13]} color="#b29b71" rotation={[.5,0,.46]} />}
    </Chibi>
  </group>;
}
function Pedestrians({ world }: { world: Journey }) {
  const crowd = useRef<Group>(null);
  const walkers = useMemo(()=>[0,1].map(()=>({speed:0,passSide:1})),[]);
  const reduced = useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)'),[]);
  useFrame(() => {
    if (!crowd.current) return;
    crowd.current.children.forEach((person, i) => {
      // Walk opposite sides of the stone path. Ease to rest before each turn.
      const clock = (reduced.matches ? 0 : world.staffSeconds) + (i ? 14 : 4);
      const phase = clock % 21;
      const side = i ? 1 : -1;
      const direction = phase < 10.5 ? 1 : -1;
      const t = phase % 10.5;
      const walk = Math.min(t,9);
      const ramp = .6;
      const speed = 10.35/(9-ramp);
      const progress = walk<ramp ? walk*walk/(2*ramp) :
        walk>9-ramp ? 9-ramp-(9-walk)**2/(2*ramp) : walk-ramp/2;
      const turn = MathUtils.smoothstep(t,9.15,10.35);
      const position = direction>0 ? 2.46+speed*progress : 12.81-speed*progress;
      person.position.x = side*position;
      const [px,pz]=world.actor.at;
      const passing=1-MathUtils.smoothstep(Math.abs(px-person.position.x),.55,1.95);
      const clearance=1-MathUtils.smoothstep(Math.abs(pz-promenade),.4,1.12);
      if(passing*clearance===0)walkers[i].passSide=pz>promenade?-1:1;
      person.position.z=promenade+walkers[i].passSide*.52*passing*clearance;
      person.rotation.y = side*direction*Math.PI*(.5-turn);
      walkers[i].speed = reduced.matches ? 0 : speed*Math.min(1,walk/ramp,(9-walk)/ramp);
    });
  });
  return <group ref={crowd} name="Garden pedestrians">
    {walkers.map((person,i)=><group key={i} position={[0,.094,promenade]} scale={.73}>
      <Chibi role={i?'attendant':'guest'} animation={()=>({
        state:person.speed>.04?'WALK':'IDLE',speed:person.speed/.73,
      })}/>
    </group>)}
  </group>;
}

function InteractionTargets({ world, state }: { world: Journey; state: Snapshot }) {
  const { t, language } = useLandingLanguage();
  const [hover, setHover] = useState<Spot['id']>();
  const surface = useThree((value) => value.gl.domElement);
  // Swing doors use their own moving meshes. Keep their keyboard/touch entries in Journey.
  const available = spots(state).filter(item=>item.id!=='locker'&&item.id!=='mg-entry'&&!item.id.startsWith('mg-office-'));
  useEffect(()=>()=>{surface.style.cursor='';},[surface]);
  const internal = state.stage === 'cabin' && state.staffPhase!=='IDLE';
  const floorY = state.stage === 'cabin' ? (internal ? world.staffCabin.y : world.cabin.y) : level(state.floor).elevation;
  const selected = available.find((item) => item.id === state.focus);
  const station = state.operations && currentStation(state.operations);
  const menuAnchors: Partial<Record<NonNullable<Snapshot['panel']>, XYZ>> = {
    doorman: [1.6, 1.81, 6.45], reception: [reception.counter[0], 1.59, reception.counter[1]], confirmed: [reception.counter[0], 1.59, reception.counter[1]],
    housekeeper: [-7.25, 1.65, 1.79], care: [-6.8, 1.48, 2.47], lifeguard: [8.43, 1.53, .06],
    attendant: [-3.7, 1.53, 3.54], menu: [-3.09, 1.42, -2.81], refreshment: [-4.58, 1.42, -2.63],
    pillow: [-1.82, 1.27, -5.43], tea: [-.34, 1.28, -.08], espresso: [.46, 1.29, -.13],
    concierge: state.floor === 1 ? [-4.08, 1.42, -4.14] : [-1.59, 1.56, 1.36],
    security: [8.06, 1.55, 3.63],
    'day-services': [reception.counter[0], 1.59, reception.counter[1]], 'day-pass': [reception.counter[0], 1.59, reception.counter[1]],
    'roof-welcome': [lift.hall[0], 1.54, lift.hall[1]], 'tea-host': [roof.tea.host[0], 1.63, roof.tea.host[1]],
    'tea-menu': [roof.tea.table[0], 1.06, roof.tea.table[1]], 'tea-service': [roof.tea.table[0], 1.06, roof.tea.table[1]],
    wardrobe: [2.47,1.31,.04], bath: [4.85,1.3,-3.56], mirror: [3.02,1.55,-4.62],
    operation: station ? stations[station].at : undefined,
  };
  const anchor = state.panel && menuAnchors[state.panel];
  function activate(event: ThreeEvent<MouseEvent>, item: Spot) {
    if (event.delta > 6 || surface.dataset.cameraDrag === 'true' || state.surface) return;
    event.stopPropagation();
    const player = event.nativeEvent.target;
    if (player instanceof HTMLCanvasElement) player.focus({ preventScroll: true });
    world.selectHotspot(item.id);
  }
  return <>
    {!state.panel&&!state.surface&&available.filter(item=>item.id==='staff-reader'||item.id==='lift-call').map(item=>{
      const lift=item.id==='staff-reader'?building.staffLift:building.lift;
      return <mesh key={item.id+'-landing'} position={[lift.x,floorY+1.1,lift.doorZ+.04]}
        onClick={e=>activate(e,item)}
        onPointerOver={event=>{event.stopPropagation();setHover(item.id);surface.style.cursor='pointer';}}
        onPointerOut={()=>{setHover(undefined);surface.style.cursor='';}}>
        <boxGeometry args={[1.8,2.14,.14]}/>
        <meshBasicMaterial color="#edc678" transparent opacity={hover===item.id?.15:0} depthWrite={false}/>
        {hover===item.id&&<Html center pointerEvents="none" zIndexRange={[25,17]}><span className="sim-world-prompt">
          {language==='en'?'Tap to call lift':'Nhấn để gọi thang'}
        </span></Html>}
      </mesh>;
    })}
    {available.map((item) => {
      const [x, y, z] = item.at;
      return <mesh key={item.id} position={[x, y + floorY, z]} onClick={(event) => activate(event, item)}
        onPointerOver={(event) => { event.stopPropagation(); setHover(item.id); surface.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHover((value) => value === item.id ? undefined : value); surface.style.cursor = ''; }}>
        <boxGeometry args={item.size} />
        <meshBasicMaterial color="#f6c780" transparent opacity={!state.panel && (hover === item.id || state.focus === item.id) ? .13 : 0} depthWrite={false} />
      </mesh>;
    })}
    {selected && !state.panel && !(state.management&&['doors','staff-reader','staff-board','staff-exit'].includes(selected.id)) && (state.stage !== 'cabin' || internal) && !['floor', 'rooftop','cutaway','exterior','overview'].includes(state.camera) &&
      <Html position={[selected.at[0], selected.at[1] + floorY + Math.min(.67, selected.size[1] / 2 + .23), selected.at[2]]}
        pointerEvents="auto" center zIndexRange={[30, 18]} className="sim-float">
        <button type="button" className="sim-world-prompt" data-object={selected.id} onClick={() => world.selectHotspot(selected.id)}>
          <kbd>E</kbd>{spotLabel(selected, t)}
        </button>
      </Html>}
    {anchor && !['floor','cutaway','rooftop','overview','exterior'].includes(state.camera) &&
      <Html position={[anchor[0], anchor[1] + floorY, anchor[2]]} calculatePosition={(object, cam, size) => {
        const projected = object.getWorldPosition(panelProjection).project(cam);
        const x = (projected.x / 2 + .5) * size.width;
        const y = (-projected.y / 2 + .5) * size.height;
        const width = Math.min(295, size.width - 22);
        const dock = size.width < 590 ? (size.width - width) / 2 : Math.min(size.width - width - 12, x + 33);
        return [Math.max(11, dock), Math.max(13, Math.min(y - 64, size.height - (size.width < 590 ? 390 : 378)))];
      }} pointerEvents="auto" zIndexRange={[38, 35]} className="sim-dialogue-root">
        <LandingLanguageScope language={language}><InteractionPanel world={world} state={state} /></LandingLanguageScope>
      </Html>}
    {state.stage === 'cabin' && state.lift.phase === 'ready' && <Html
      position={[lift.x + .59, floorY + 1.72, lift.z - .015]} zIndexRange={[19, 14]} center pointerEvents="none">
      <small className="sim-cabin-hint">{t(state.dayPass ? 'Vé chỉ mở tầng đại sảnh và sân thượng.' : 'Chạm nút số trên bảng điều khiển')}</small>
    </Html>}
  </>;
}

const panelProjection = new Vector3();

function spotLabel(item: Spot, t: (text: string) => string) {
  const parts = item.label.match(/^Tầng (\d) · (.+)$/);
  if (parts) return t('Tầng') + ' ' + parts[1] + ' · ' + t(parts[2]);
  const door = item.label.match(/^(Cửa phòng|Chạm thẻ vào khóa phòng) (\d+)$/);
  return door ? t(door[1]) + ' ' + door[2] : t(item.label);
}

export default function HotelScene({ world, state, low, roofPreview,remote,frontage,visibleFloor }: { visibleFloor:boolean; remote:boolean; frontage:boolean; world: Journey; state: Snapshot; low: boolean; roofPreview: boolean }) {
  const {language}=useLandingLanguage();
  const floor = roofPreview ? 5 : state.floor;
  const {rfOpen}=useHotelShift();
  const watch=state.observation, cut=!!watch&&!(state.stage==='arrival'&&watch.local);
  const outside = state.stage === 'arrival' && !roofPreview&&!cut;
  const streetWalk = outside && state.camera==='exterior';
  const inRoom = roomZone(state) && !roofPreview;
  const suite=roomLevel(floor)?.room;
  const floorPlan=inRoom&&cut&&!watch.local;
  // The detailed suite uses its own room coordinates. Do not draw
  // the floor's gym, staff station or bar in the same local space.
  const detailedSuite=inRoom&&!floorPlan&&(!!state.suiteId||!(state.roomId||state.management));
  const visits=useSyncExternalStore(counter.subscribe,counter.read).book?.arrivals;
  const incoming=!world.tour&&guests(visits).some(v=>v.phase==='enter'||v.phase==='exit');
  const inspect=cut&&!floorPlan&&inRoom&&!state.privacy&&!(state.roomId||state.management)&&!state.suiteId&&!!suite&&world.canInspectEmptyRoom?.(suite);
  const y = level(floor).elevation;
  const surface = useThree((s) => s.gl.domElement);
  const extension=floor===5?terraceFront-PLAN_BOUNDS.front:0;
  const surfaceSize:XYZ=[level(floor).width,.01,level(floor).depth+extension];
  function walk(event: ThreeEvent<MouseEvent>) {
    if (stairAt((event.point.x/SITE_SCALE),(event.point.z/SITE_SCALE)))return;
    if (event.nativeEvent.defaultPrevented || event.delta > 6 || roofPreview || surface.dataset.cameraDrag === 'true') return;
    event.stopPropagation(); surface.focus({ preventScroll: true });
    if((state.management||frontage&&(event.point.z/SITE_SCALE)>=apronEdge)&&!world.canWalk((event.point.x/SITE_SCALE),(event.point.z/SITE_SCALE)))return;
    world.walk([(event.point.x/SITE_SCALE), (event.point.z/SITE_SCALE)]);
  }
  return <>
    {!streetWalk&&<group position={[0,y,0]}>
      {cut&&visibleFloor&&<DutyRoster floor={floor} world={world}/>}
      {(floor===6||floor===7)&&<BanquetService world={world} floor={floor}/>}
      {floor===7&&<WeddingCenter world={world}/>}
      {!detailedSuite&&<>
        <Interiors floor={floor}/>
        <Amenities floor={floor} spaCut={roofPreview&&state.section==='cut'} winter={world.season==='Đông'} cut={cut}/>
      </>}
      {visibleFloor&&<MascotDieu world={world} floor={floor}/>}
    </group>}
    {!streetWalk&&<Landing floor={floor} management={state.management} />}
    {visibleFloor&&(floor!==5||rfOpen)&&(floorPlan||!world.tour&&(state.management||!state.operations&&floor===1))&&(!inRoom||floorPlan||(state.roomId||state.management)&&!state.suiteId)&&
      <group position={[0,y,0]}><VisitActors roster={floorPlan} floor={floor} Cart={Cart} world={world}/></group>}
    {floor === 1 && <>{!streetWalk&&<group position={[0, y, 0]}>
      <group position={[0,2.58,-.08]}>
        <Tube at={[0,.166,0]} size={[.072,.332,.072]} color="#b98e3b"/>
        {[.85,.53,.27].map((r,i)=><group key={r} position={[0,-.12*i,0]}>
          <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[r,.027,6,24]}/><meshStandardMaterial color="#b8860b" metalness={.6}/></mesh>
          {Array.from({length:low?7:14},(_,n)=>n*2*Math.PI/(low?7:14)).map(a=>
            <mesh key={a} position={[r*Math.cos(a),-.10,r*Math.sin(a)]} scale={[.046,.135,.046]}>
              <octahedronGeometry/><meshStandardMaterial color="#fff8e2" emissive="#ffc774" emissiveIntensity={.59}/>
            </mesh>)}
        </group>)}
        {!low&&<pointLight intensity={2.2} distance={5} color="#ffe1a5"/>}
      </group>
      <Lobby office={Boolean(state.operations)} />
      {state.operations && <Suspense fallback={null}><BackOffice {...{state,world}} /></Suspense>}
    </group>}<ArrivalDoor open={state.entrance||incoming} /></>}
    {frontage&&<><Staff role={state.management&&!visits?'bell':'door'} at={[1.6,.35,6.46]} facing={-.92} world={world} panel="doorman" />{!low && <Pedestrians world={world} />}</>}
    {floor === 1 && !streetWalk && <>
        <Staff role="desk" at={[reception.staff[0],y,reception.staff[1]]} world={world} panel="reception" />

        <Staff role="security" at={state.management?[3.44,y,3.63]:[8.06,y,3.63]} facing={-.8} world={world} panel="security" />
      </>}
    {inRoom && <group position={[0,y,0]}>
      {floorPlan?<GuestFloor floor={floor}/>:(state.roomId||state.management)&&!state.suiteId?<RoomGallery floor={floor}/>:<>
      <Corridor floor={floor} unlocked={state.door} world={world} />
        <group visible={!cut||!!inspect}><Suspense fallback={null}><Suite world={world} floor={floor} state={state} /></Suspense></group></>}
      <Staff floor={floor} role="house" at={state.suiteId||state.operations?[-7.25,0,1.79]:[8.76,0,-8.07]} facing={.37} world={world} panel="housekeeper" />
      {state.request?.phase === 2 && <Orb at={[-2.05, 1.98, 1.41]} size={[.16,.16,.16]} color="#ffcd8d" glow={.72} />}
      {state.request?.phase === 3 && <Box at={[-1.21,.25,1.78]} size={[.63,.21,.4]} color="#f9ecda" />}
    </group>}
    {inRoom&&cut&&!floorPlan&&<group position={[0,y,0]} name="privacy">
      {((state.roomId||state.management)&&!state.suiteId?paRooms.filter(r=>r.floor===floor).map(r=>r.rect):
        [inspect?[4.04,-4.6,3.68,4.44]:building.room.bounds,[-2.1,4.54,8.5,2.23]]).map(([x,z,w,d],i)=>
        <group key={i} name={'privacy/'+floor+'/'+i} position={[x,level(floor).height-.155,z]}>
          <Box at={[0,0,0]} size={[w,.12,d]} color="#967050"/>
          <Box at={[0,.072,0]} size={[w-.18,.03,d-.18]} color="#ead9ba"/>
          {i===0&&!state.roomId&&<Label text={inspect?'RIÊNG TƯ':suite+'  ·  RIÊNG TƯ'} at={[0,.097,0]} width={inspect?2.6:4.4} height={.74} rotation={[-Math.PI/2,0,0]}/>}
        </group>)}
    </group>}
    {floor === 5 && <group position={[0,y,0]}>
      <Suspense fallback={null}><Rooftop world={world} state={state} low={low} /></Suspense>
      {!state.poolClosed&&<><Staff floor={floor} role="lifeguard" at={[8.74,.53,.08]} facing={-.94} world={world} panel="lifeguard" />
      <Staff floor={floor} role="attendant" at={[-10,0,.15]} facing={.4} world={world} panel="attendant" /></>}
      <Staff floor={floor} role="bartender" at={[roof.bar[0],0,-3.78]} world={world} panel="menu" />
    </group>}
    {!streetWalk&&!state.operations&&<group position={[0,y,0]}><ServiceOffice world={world} floor={floor} cut={cut}/></group>}
    {level(floor).kind==='executive' && (state.management||cut) && <group position={[0,y,0]}>
      <Suspense fallback={null}><ExecutiveFloor {...{world,state,low}} lang={language==='en'?'en':'vi'}/></Suspense>
    </group>}
    {!streetWalk && !['floor','cutaway','overview'].includes(state.camera) && state.stage !== 'cabin' && <group position={[0,y,0]}>
      <CoreShell floor={floor} world={world} cut={cut}/>
    </group>}
    {!remote && !outside && !roofPreview && <ElevatorCabin world={world} state={state} />}
    {!remote && !outside && !roofPreview && (floor===1 || state.management || state.checkedIn || state.dayPass) &&
      <Suspense fallback={null}><StaffElevator {...{world,state}} /></Suspense>}
    {!remote&&!roofPreview && <>
      {frontage&&<mesh name="Garden walk" position={[0,.094,gardenLawn[1]]} onClick={walk}>
        <boxGeometry args={[gardenLawn[2],.01,gardenLawn[3]]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/>
      </mesh>}
      <mesh position={[0,y+.008,building.centerZ+extension/2]} onClick={walk}>
        <boxGeometry args={surfaceSize} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {state.stage === 'roof' && !state.water && !state.panel && mayUse(state, 'pool') &&
        <mesh position={[roof.pool[0], y + .081, roof.pool[1]]} rotation={[-Math.PI / 2, 0, 0]} onClick={(event) => {
          if (event.delta > 6 || surface.dataset.cameraDrag === 'true') return;
          event.stopPropagation(); surface.focus({ preventScroll: true }); world.interact('ladder');
        }}>
          <planeGeometry args={[roof.pool[2], roof.pool[3]]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>}
      {state.destination && <group>
        <mesh position={[state.destination[0], y + .089, state.destination[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[.14, .225, 28]} /><meshBasicMaterial color="#f2ce84" transparent opacity={.9} depthWrite={false} />
        </mesh>
        <Line points={[[world.actor.at[0], y + .092, world.actor.at[1]],
          ...world.routeGuide().map(([x, z]): XYZ => [x, y + .092, z])]} color="#d9b574" lineWidth={1.2} transparent opacity={.36} />
      </group>}
      {state.management&&state.camera!=='follow' ? state.cinematicShot===undefined && <Suspense fallback={null}><ManagerBody world={world} state={state} /></Suspense> : <Avatar world={world} state={state} />}
      {state.management && (floor===1 || floor===5&&rfOpen) && (state.managementTraffic ?? 0) > 0 && !outside && Array.from({ length: state.managementTraffic ?? 0 }, (_, index) =>
        <group key={index} position={floor === 5 ? [-5.3+index*.72, y, 1.6] : [-5.8+index*.65,y,-.1]} scale={.74}>
          <Chibi role="guest" styleId={index+1} animation={() => ({ state: index % 2 ? 'TALK' : 'IDLE' })} />
        </group>)}
      {state.bell && <Bellboy world={world} />}
      {!watch&&!world.tour&&<InteractionTargets world={world} state={state} />}
    </>}
  </>;
}

