import {FinishPlane} from './Finishes';
import {Christmas,DoorWreath} from './Christmas';
import {paRooms} from './pa01';
import { Suspense, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Shape, type Group } from 'three';
import { facingRoom, executiveFloor, FLOOR_CONFIG, level, physicalFloor, roomLevel, storyBuilding as building, type Floor, type XYZ } from './building';
import type { Journey, Snapshot } from './journey';
import { HingedLeaf } from './HingedLeaf';
import { suiteLeaf, facingLeaf } from './doors';
import { StaticFittings, Model, Orb, SoftBox as Box, Tube } from './Shapes';
import { useLandingLanguage } from '../../i18n/LandingLanguageContext';

export const finishes = { alabaster: '#e8d3ad', stone: '#cdb293', walnut: '#563321', bronze: '#aa8550', carpet: '#823b48', cream: '#fff1db', dark: '#292b2d', glass: '#77a5a6', brass: '#c3a574' };
const { cream, alabaster, stone, walnut, bronze, dark, glass } = finishes;
const { lift, reception, entrance, stairs } = building;

export function Label({ text, at, width, height, rotation = [0, 0, 0] }: {
  text: string; at: XYZ; width: number; height: number; rotation?: XYZ;
}) {
  const { t } = useLandingLanguage();
  const wording = t(text);
  const map = useMemo(() => {
    const image = document.createElement('canvas');
    const ratio = width / height;
    image.width = Math.min(1024, Math.max(144, Math.round(192 * ratio)));
    image.height = 192;
    const ink = image.getContext('2d')!;
    ink.fillStyle = '#0f172a'; ink.fillRect(0, 0, image.width, image.height);
    ink.strokeStyle = '#b99761'; ink.lineWidth = 6; ink.strokeRect(10, 10, image.width - 20, 172);
    ink.font = '600 ' + (ratio < 1.38 ? 109 : 65) + 'px Georgia';
    ink.textAlign = 'center'; ink.textBaseline = 'middle';
    ink.fillStyle = '#ffe4ad'; ink.fillText(wording, image.width / 2, 98, image.width - 33);
    return image;
  }, [height, wording, width]);
  return <mesh position={at} rotation={rotation}>
    <planeGeometry args={[width, height]} /><meshBasicMaterial toneMapped={false}><canvasTexture key={wording} attach="map" image={map} /></meshBasicMaterial>
  </mesh>;
}

export function Swing({ at, target, children }: { at: XYZ; target: number; children: ReactNode }) {
  const pivot = useRef<Group>(null);
  useFrame((_, delta) => {
    if (pivot.current) pivot.current.rotation.y = MathUtils.damp(pivot.current.rotation.y, target, 9.5, Math.min(.18, delta));
  });
  return <group ref={pivot} position={at}>{children}</group>;
}

export function ArrivalDoor({ open }: { open: boolean }) {
  const doors = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!doors.current) return;
    for (const [index, panel] of doors.current.children.entries())
      panel.position.x = MathUtils.damp(panel.position.x, (index ? 1 : -1) * (open ? 1.73 : .69), 8.5, Math.min(.18, delta));
  });
  return <group position={[0, level(1).elevation, entrance.threshold[1] + .1]}>
    {[-1.53, 1.53].map((x) => <Box key={x} at={[x, 1.23, 0]} size={[.105, 2.47, .14]} color={bronze} />)}
    <Box at={[0, 2.45, 0]} size={[3.24, .13, .15]} color={walnut} />
    <group ref={doors}>{[-.69, .69].map((x) => <group key={x} position={[x, 0, 0]}>
      <Box at={[0, 1.18, 0]} size={[1.37, 2.35, .057]} color={glass} opacity={.46} />
      {[-.66, .66].map((a) => <Box key={a} at={[a, 1.17, .026]} size={[.048, 2.35, .083]} color={bronze} />)}
      <Box at={[x > 0 ? -.49 : .49, 1.22, .08]} size={[.045, .48, .054]} color={bronze} />
    </group>)}</group>
  </group>;
}
function column(at: XYZ, height: number) {
  return <group position={at}>
    <Box at={[0, .075, 0]} size={[.53, .15, .52]} color={stone} />
    <Tube at={[0, height / 2, 0]} size={[.32, height, .32]} color={alabaster} />
    <Tube at={[0, height - .12, 0]} size={[.51, .14, .51]} color={bronze} />
  </group>;
}
function Seating({ x, z, color = '#6e8277', flip = false }: { x: number; z: number; color?: string; flip?: boolean }) {
  return <group position={[x, 0, z]} rotation={[0, flip ? Math.PI : 0, 0]}>
    <Box at={[0, .31, 0]} size={[2.21, .38, .79]} color={walnut} />
    <Box at={[0, .49, 0]} size={[2.16, .23, .73]} color={color} />
    <Box at={[0, .75, -.31]} size={[2.22, .65, .23]} color={color} />
    {[-1, 1].map((p) => <Box key={p} at={[p * 1.06, .56, .02]} size={[.18, .35, .77]} color={color} />)}
    {[-.66, .65].map((p) => <Box key={p} at={[p, .77, -.12]} size={[.43, .43, .16]} color={p < 0 ? '#ceb08b' : '#a9776b'} rotation={[-.13, 0, p * .19]} />)}
  </group>;
}
function ReceptionJoinery(){
  const arch=useMemo(()=>{
    const s=new Shape();
    s.moveTo(-.81,0);s.lineTo(-.81,1.8);
    s.absarc(0,1.8,.81,Math.PI,0,true);s.lineTo(.81,0);s.closePath();
    return s;
  },[]);
  return <>
    <Box at={[2.54,1.38,-4.895]} size={[5.74,2.76,.13]} color={walnut}/>
    {[-1.8,0,1.8].map(x=><group key={x} position={[2.54+x,0,-4.814]}>
      <mesh><shapeGeometry args={[arch,16]}/><meshStandardMaterial color={bronze}/></mesh>
      <mesh position={[0,.035,.01]} scale={[.926,.966,1]}>
        <shapeGeometry args={[arch,16]}/><meshStandardMaterial color="#214348" roughness={.58}/>
      </mesh>
      {[-.58,.58].map(dx=><Box key={dx} at={[dx,1,.02]} size={[.016,1.97,.025]} color={bronze}/>)}
    </group>)}
    {[-6.43,-.39,5.32].map(x=><group key={x} position={[x,0,-4.55]}>
      <Tube at={[0,1.409,0]} size={[.32,2.818,.32]} color={alabaster}/>
      <Tube at={[0,2.57,0]} size={[.48,.13,.48]} color={bronze}/>
      <Tube at={[0,.18,0]} size={[.46,.36,.46]} color={walnut}/>
      <Orb at={[0,1.71,.21]} size={[.175,.46,.18]} color="#ffdfa2" glow={.85}/>
    </group>)}
    <Box at={[-.55,2.72,-4.65]} size={[11.45,.14,.44]} color={walnut}/>
    <Box at={[-.55,2.623,-4.56]} size={[11.45,.047,.41]} color={bronze}/>
    <Box at={[2.54,.1,-4.657]} size={[5.62,.2,.26]} color={walnut}/>
  </>;
}
function Deck({ floor }: { floor: Floor;management?:boolean }) {
  const entry = level(floor);
  const w = entry.width, d = entry.depth, z = building.centerZ;
  const holes:[number,number,number,number][]=[
    [lift.x,lift.z,lift.w+.46,lift.d+.16],
  ];
  holes.push(building.staffLift.restricted as [number,number,number,number]);
  if(floor!==1)holes.push([stairs.x,stairs.z,stairs.w,stairs.d]);
  if(floor===5)holes.push(building.rooftop.pool);
  return <FinishPlane area={[0,z,w,d]} cuts={holes} kind={floor===5?'teak':floor===6?'walnut':'stone'} y={0}/>;
}
export function Landing({ floor,management }: { floor: Floor;management?:boolean }) {
  return <group position={[0, level(floor).elevation, 0]}>
    <Deck floor={floor} management={management} />
    {<group position={[lift.x, 0, lift.doorZ + .135]} rotation={[0,lift.facingAngle,0]}>
      {[-1.05, 1.05].map((x) => <Box key={x} at={[x, 1.12, 0]} size={[.14, 2.24, .24]} color={bronze} />)}
      <Box at={[0, 2.18, 0]} size={[2.23, .15, .24]} color={bronze} />
      <Label text={physicalFloor[floor]} at={[0, 2.04, .14]} width={.69} height={.24} />
    </group>}
  </group>;
}
export function Lobby({ office = false }: { office?: boolean }) {
  return <StaticFittings key={office ? "office" : "guest"}>
    <Christmas area="lobby"/>
    <FinishPlane area={[0,2.365,2.52,6.98]} kind="runner" y={.006}/>
    {[-1,1].map(side=><group key={side}>
      <Box at={[side*10.37,.003,.51]} size={[.032,.004,9.72]} color={bronze}/>
      <Box at={[side*5.86,.003,5.39]} size={[9,.004,.032]} color={bronze}/>
    </group>)}
    {[-8.43,8.43].map(x=><group key={x}>{column([x,0,4.97],2.68)}</group>)}
    <group position={[-4.34,1.48,-4.8]}>
      <Box at={[0,0,0]} size={[3.74,1.65,.13]} color={bronze}/>
      <Box at={[0,0,.08]} size={[3.56,1.49,.09]} color="#183b45"/>
      <mesh position={[.55,.29,.15]}><circleGeometry args={[.33,24]}/><meshBasicMaterial color="#f5d392"/></mesh>
      {[-1.04,-.29,.61,1.1].map((x,i)=><mesh key={x} position={[x,-.52,.19+i*.013]} scale={[.82,.32+(i%2)*.28,1]}>
        <circleGeometry args={[1,14,0,Math.PI]}/><meshBasicMaterial color={['#477a71','#90a888','#4c7770','#b38f53'][i]}/>
      </mesh>)}
    </group>
    {[.71,4.55].map(x=><group key={x} position={[x,1.12,-2.55]}>
      <Box at={[0,.12,0]} size={[.27,.25,.26]} color="#ecce9d"/>
      {[-1,0,1].map(n=><mesh key={n} position={[n*.12,.34,0]} rotation={[0,0,-n*.65]} scale={[.09,.28,.075]}>
        <octahedronGeometry/><meshStandardMaterial color={n?'#416a49':'#7d925c'}/>
      </mesh>)}
    </group>)}
    <group position={[-9.7,0,.62]} rotation={[0,1.1,0]}>
      <Box at={[0,.32,0]} size={[.83,.4,.78]} color="#295654"/>
      <Box at={[0,.69,-.35]} size={[.87,.83,.15]} color="#295654"/>
      {[-1,1].map(k=><Box key={k} at={[.38*k,.52,0]} size={[.13,.39,.81]} color="#c49353"/>)}
    </group>
    <ReceptionJoinery/>
    <group scale={[1,.81,1]} position={[reception.counter[0], 0, reception.counter[1]]}>
      <Box at={[0, .46, 0]} size={[4.2, .92, 1.18]} color={walnut} />
      <Box at={[0, 1, 0]} size={[4.37, .18, 1.31]} color={alabaster} />
      <Box at={[0, .23, .599]} size={[4.06, .05, .041]} color={bronze} />
      {Array.from({ length: 18 }, (_, i) => <Box key={i} at={[-1.99 + i * .23, .6, .599]} size={[.039, .61, .054]} color={i % 4 ? '#76533b' : bronze} />)}
      {[1.43, -1.2].map((x) => <group key={x} position={[x, 1.08, -.22]}>
        <Box at={[0, .17, 0]} size={[.11, .37, .14]} color={dark} />
        <Box at={[0, .38, .025]} size={[.62, .39, .075]} color="#1d2d38" />
        <Box at={[0, .38, .068]} size={[.56, .32, .01]} color="#54717a" />
      </group>)}
      <Label text="LỄ TÂN" at={[0, .65, .65]} width={1.96} height={.27} />
    </group>
    <Label text="AURELIA GRAND SAIGON" at={[2.54, 2.12, -4.74]} width={4.79} height={.4} />
    {(office ? [-1] : [-1, 1]).map((side) => <group key={side}>
      <Box at={[side * 7.82, .025, 2.63]} size={[3.15, .037, 2.55]} color="#b1877a" />
      <Seating x={side * 7.82} z={side > 0 ? 2.43 : 2.57} flip={side < 0} />
      <Tube at={[side * 7.82, .52, 3.81]} size={[1.13, .12, .72]} color={walnut} />
      <Tube at={[side * 7.82, .26, 3.81]} size={[.15, .48, .15]} color={bronze} />
      <Tube at={[side * 7.91, .65, 3.8]} size={[.21, .26, .22]} color="#789589" />
    </group>)}
    {!office && <><Box at={[7.94, .51, -.35]} size={[2.1, .99, .64]} color={walnut} />
    <Label text="HÀNH LÝ" at={[7.94, .71, .006]} width={1.12} height={.24} /></>}
    <Suspense fallback={null}>
      <Model model="plantsmall2" at={[-9.8, .02, 3.05]} height={1.46} />
      {!office && <Model model="lamproundfloor" at={[9.39, 0, -.35]} height={1.91} />}
    </Suspense>
  </StaticFittings>;
}
export function Corridor({ floor, unlocked, world }: { floor: Floor; unlocked: boolean; world:Journey }) {
  const info = roomLevel(floor)!;
  const doorX = info.roomDoor[0];
  // The close-up keeps its working keycard and opposite door. Show the adjoining
  // pair as closed rooms, never mounting another guest's private interior.
  const active=world.get().suiteId??info.room;
  // The Sky Bar wing has no opposite guest rooms. Use physical neighbours
  // rather than synthesising sequential numbers (e.g. 706).
  const rooms=paRooms.filter(r=>r.floor===floor);
  const here=rooms.find(r=>r.roomId===active);
  const adjacent=rooms.filter(r=>r!==here)
    .sort((a,b)=>Math.abs(a.x-(here?.x??0))-Math.abs(b.x-(here?.x??0)));
  const same=adjacent.find(r=>r.side===here?.side);
  const opposite=adjacent.filter(r=>r.side!==here?.side);
  const neighbours=[same,opposite[1]].filter(r=>!!r);
  return <>
    <Christmas area="hall"/>
    {neighbours.map((neighbor,side)=><group key={side} position={[-4.52,0,side?3.24:1.34]} rotation={[0,side?Math.PI:0,0]}>
      <Box at={[0,1.06,0]} size={[1.24,2.12,.075]} color={walnut}/>
      <Box at={[0,1.05,.048]} size={[1.08,1.97,.04]} color="#795236"/>
      <Box at={[.43,1,.093]} size={[.13,.32,.054]} color={dark}/>
      <Box at={[.36,.97,.135]} size={[.24,.045,.043]} color={bronze}/>
      <Label text={neighbor.roomId} at={[0,1.69,.076]} width={.49} height={.24}/>
      <DoorWreath/>
    </group>)}
    {!opposite[1]&&<Box at={[-4.52,1.11,3.39]} size={[1.24,2.22,.14]} color={alabaster}/>}
    <FinishPlane kind="runner" area={[0,3.02,18.64,2.2]} across y={.006}/>
    <Box at={[-4.43, 1.11, 1.19]} size={[3.55, 2.21, .23]} color={alabaster} />
    <Box at={[2.3, 1.11, 1.19]} size={[7.26, 2.21, .23]} color={alabaster} />
    <Box at={[doorX, 2.23, 1.18]} size={[1.44, .15, .31]} color={walnut} />
    {[-.66, .66].map((d) => <Box key={d} at={[doorX + d, 1.08, 1.21]} size={[.115, 2.17, .27]} color={walnut} />)}
    <HingedLeaf world={world} door={world.suiteDoor} leaf={suiteLeaf} id="locker" height={2.1}>
      <Box at={[.61, 1.06, 0]} size={[1.22, 2.1, .12]} color={walnut} />
      <Box at={[.61, 1.24, .073]} size={[.94, 1.55, .044]} color="#68432e" />
      <Box at={[1.068, 1.08, .101]} size={[.143, .38, .071]} color="#2e3540" />
      <Box at={[1.048, 1.11, .153]} size={[.167, .051, .059]} color={bronze} />
      <Orb at={[1.07, 1.205, .142]} size={[.042, .041, .018]} color={unlocked ? '#74dc9c' : '#d98e61'} glow={.9} />
      <Box at={[1.048, 1.11, -.09]} size={[.167, .051, .059]} color={bronze} />
    </HingedLeaf>
    <Box at={[-4.39,1.11,3.39]} size={[3.52,2.22,.14]} color={alabaster}/>
    <Box at={[.365,1.11,3.39]} size={[3.67,2.22,.14]} color={alabaster}/>
    {[-6.11,2.16].map(x=><Box key={x} at={[x,1.11,4.19]} size={[.12,2.22,1.68]} color={walnut}/>)}
    <Box at={[-1.97,1.11,4.98]} size={[8.34,2.22,.12]} color={cream}/>
    <Box at={[-4.65,.26,4.22]} size={[2.23,.52,1.25]} color={walnut}/>
    <Box at={[-4.65,.56,4.22]} size={[2.17,.18,1.19]} color="#fffaf2"/>
    <Box at={[-5.42,.72,4.22]} size={[.45,.16,.86]} color={cream}/>
    <Box at={[1.6,.83,4.15]} size={[.63,1.66,1.04]} color={walnut}/>
    <Box at={[.13,1.55,4.89]} size={[1.89,.98,.06]} color="#284456"/>
    <Label text={opposite[0]?.roomId??(floor===4?'Sky Bar':facingRoom(floor))} at={[-1.12,1.73,3.29]} width={.46} height={.24} rotation={[0,Math.PI,0]}/>
    <HingedLeaf world={world} door={world.facingDoor} leaf={facingLeaf} id="facing-lock" height={2.1}>
      <Box at={[.58,1.06,0]} size={[1.16,2.1,.108]} color={walnut}/>
      <Box at={[.58,1.13,-.065]} size={[.93,1.74,.03]} color="#72462e"/>
      <Box at={[1,1.14,-.11]} size={[.16,.084,.1]} color={bronze}/>
    </HingedLeaf>
    <Label text={world.get().suiteId??info.room} at={[doorX + .9, 1.77, 1.325]} width={.42} height={.22} />
    <Label text="← PHÒNG · THANG MÁY →" at={[.88, 2.07, 1.315]} width={3.52} height={.27} />
    {[-5.56, .29, 4.96].map((x) => <group key={x} position={[x, 0, 1.33]}>
      <Box at={[0, 1.5, .008]} size={[.159, .42, .035]} color={bronze} />
      <Tube at={[0, 1.67, .102]} size={[.25, .29, .172]} color="#f9d7a7" glow={.5} />
    </group>)}
    <Box at={[-8.94, 1, .29]} size={[2.22, 1.98, .76]} color={walnut} />
    <Label text="ĐỒ VẢI" at={[-8.94, 1.55, .687]} width={.91} height={.25} />

  </>;
}
export function ElevatorCabin({ world, state }: { world: Journey; state: Snapshot }) {
  const cabin = useRef<Group>(null), doors = useRef<Group>(null);
  useFrame(() => {
    const pose=state.lift.phase==='idle'&&world.visitCabin||world.cabin;
    if (cabin.current) cabin.current.position.y = pose.y;
    if (doors.current) for (const [i, door] of doors.current.children.entries()) door.position.x = (i ? 1 : -1) * (.475 + pose.open * .86);
  });
  const side = lift.w / 2;
  const display = physicalFloor[state.lift.displayed];
  const signal = ['calling', 'opening', 'boarding'].includes(state.lift.phase) ? '#edc180' : '#89a99a';
  return <>
    <group position={[lift.callX, level(state.floor).elevation, lift.doorZ + .13]}>
      <Box at={[0, 1.4, 0]} size={[.281, .43, .119]} color={walnut} />
      <Box at={[0, 1.46, .069]} size={[.19, .164, .047]} color={signal} glow={signal === '#edc180' ? .8 : .12} />
      <Label text={state.floor === 5 ? '↓' : '↑'} at={[0, 1.462, .099]} width={.102} height={.112} />
      {state.floor < 5 && state.floor > 1 && <Label text="↓" at={[0, 1.298, .087]} width={.11} height={.104} />}
    </group>
    <group ref={cabin} position={[lift.x, world.cabin.y, lift.z]} rotation={[0,lift.facingAngle,0]}>
      <Box at={[0, -.051, 0]} size={[lift.w, .113, 1.8]} color={alabaster} />
      <Box at={[0, .02, .03]} size={[1.78, .041, 1.55]} color="#876052" />
      <Box at={[0, 2.22, -.07]} size={[2.02, .09, 1.73]} color={bronze} />
      {[-side, side].map((x) => <group key={x}>
        <Box at={[x, 1.06, 0]} size={[.082, 2.12, 1.88]} color={glass} opacity={.37} />
        <Box at={[x, .11, 0]} size={[.091, .22, 1.88]} color={walnut} />
        <Box at={[x, 1, .02]} size={[.105, .088, 1.74]} color={bronze} />
      </group>)}
      <Box at={[0, 1.04, -.88]} size={[2.04, 2.1, .09]} color="#647882" opacity={.71} />
      <Box at={[0, .87, -.809]} size={[1.81, .08, .1]} color={bronze} />
      <group ref={doors} position={[0, 0, .83]}>{[-1, 1].map((side) => <group key={side} position={[side * .475, 0, 0]}>
        <Box at={[0, 1.05, 0]} size={[.95, 2.1, .1]} color={glass} opacity={.55} />
        <Box at={[side * .435, 1.05, .011]} size={[.074, 2.12, .123]} color={bronze} />
        <Box at={[0, .15, .011]} size={[.91, .29, .099]} color={walnut} />
      </group>)}</group>
      <Label text={display} at={[0, 1.97, -.811]} width={.47} height={.265} />
      <Label text={display} at={[0, 2.17, .905]} width={.52} height={.215} />
      <Box at={[.944, 1.41, -.105]} size={[.1, .93, .55]} color={walnut} />
      {FLOOR_CONFIG.map(({ id }, i) => {
        const locked = id===executiveFloor&&!state.management||state.dayPass && id !== 1 && id !== 5;
        return <group key={id}>
          <Box at={[.877, 1.3 + Math.floor(i / 2) * .19, .05 - (i % 2) * .245]} size={[.037, .161, .162]}
            color={locked ? '#302b2b' : id === state.lift.to ? '#f3bd70' : bronze} glow={id === state.lift.to ? .55 : 0} />
          <Label text={locked ? '—' : physicalFloor[id]} at={[.848, 1.3 + Math.floor(i / 2) * .19, .05 - (i % 2) * .245]} width={.136} height={.133} rotation={[0, -Math.PI / 2, 0]} />
        </group>;
      })}
      <Label text="〈〉" at={[.848, 1.11, .05]} width={.145} height={.13} rotation={[0, -Math.PI / 2, 0]} />
      <Label text="〉〈" at={[.848, 1.11, -.195]} width={.145} height={.13} rotation={[0, -Math.PI / 2, 0]} />
    </group>
  </>;
}

