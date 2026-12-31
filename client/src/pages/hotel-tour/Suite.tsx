import {FinishPlane} from './Finishes';
import { Suspense, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group } from 'three';
import {roomById} from './pa01';
import { bedPlacement, level, storyBuilding as building, type Floor } from './building';
import { finishes, Label, Swing } from './BuildingInterior';
import { Model, Orb, SoftBox as Box, Tube } from './Shapes';
import {Handset,SuiteService} from './SuiteService';
import {bedding} from './roomCalls';
import type { Snapshot,Journey } from './journey';

const { walnut, alabaster, cream, bronze, dark, glass } = finishes;
const linen = '#f2e9d9', moss = '#697d6a', slate = '#4b6377', marble = '#ded8cd';
function Cloth({ x, z, width, open, right }: { x: number; z: number; width: number; open: boolean; right?: boolean }) {
  const curtain = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!curtain.current) return;
    const t = Math.min(.18, delta);
    curtain.current.position.x = MathUtils.damp(curtain.current.position.x, x + (right ? 1 : -1) * (open ? width * .46 : 0), 7.8, t);
    curtain.current.scale.x = MathUtils.damp(curtain.current.scale.x, open ? .18 : 1, 7.8, t);
  });
  return <group ref={curtain} position={[x, 0, z]}>{Array.from({ length: 9 }, (_, i) =>
    <Box key={i} at={[(i - 4) * width / 9, 1.26, i % 2 * .035]} size={[width / 8.8, 2.24, .104]} color={i % 2 ? '#967761' : '#aa8a6e'} />)}
  </group>;
}
function PanoramicWindow({ open, floor }: { open: boolean; floor: Floor }) {
  const [,center,,depth]=building.room.bounds;
  const z=center-depth/2+.05,h=level(floor).height;
  return <>
    <Box at={[-.22,(h+2.49)/2,z]} size={[11.98,h-2.49,.15]} color={alabaster}/>
    <Box at={[2.08,1.25,z]} size={[1.26,2.5,.15]} color={alabaster}/>
    <Box at={[-2.37,2.57,z+.13]} size={[7.74,.058,.21]} color={bronze}/>
    <Box at={[-2.37, .15, z]} size={[7.64, .32, .22]} color={walnut} />
    <Box at={[-2.37, 2.42, z]} size={[7.64, .17, .27]} color={walnut} />
    <Box at={[-2.37, 1.42, z + .05]} size={[7.64, 2.08, .032]} color="#98bdc9" opacity={.19} />
    {[-6.07, -4.13, -2.33, -.45, 1.34].map((x) => <Box key={x} at={[x, 1.37, z + .048]} size={[.07, 2.23, .13]} color={bronze} />)}
    <Box at={[-2.36, 2.37, z + .25]} size={[7.59, .056, .11]} color={bronze} />
    <Cloth x={-4.19} z={z + .27} width={3.65} open={open} /><Cloth x={-.52} z={z + .27} width={3.65} open={open} right />
  </>;
}
function Bed({ state,pillow, floor,twin }: { state:Snapshot;pillow: boolean; floor: Floor;twin:boolean }) {
  const place = bedPlacement(floor);
  const colors=state.linen&&bedding[state.linen],king=state.cushion==='King Plush';
  return <group position={place.at} rotation={[0,place.yaw ?? 0,0]} scale={place.scale}>
    <Box at={[0, .026, .08]} size={[4.21, .038, 3.79]} color="#a58975" />
    <Box at={[0, .05, .11]} size={[3.89, .024, 3.43]} color="#bcaa91" />
    {twin?[-.83,.83].map(x=><Box key={x} at={[x,.34,0]} size={[1.36,.52,3.05]} color={walnut}/>):<Box at={[0, .34, 0]} size={[3.08, .52, 3.05]} color={walnut} />}
    <Box at={[0, .88, -1.46]} size={[3.25, 1.35, .19]} color={floor === 2 ? moss : slate} />
    {[-1.2, -.8, -.4, 0, .4, .8, 1.2].map((p) => <Box key={p} at={[p, .93, -1.34]} size={[.043, 1.17, .04]} color={bronze} />)}
    {(twin?[-.83,.83]:[0]).map(x=><group key={x} position={[x,0,0]} scale={[twin?.44:1,1,1]}>
    <Box at={[0, .642, 0]} size={[3.02, .23, 2.98]} color={linen} />
    <Box at={[0, .795, .43]} size={[3.02, .132, 2.02]} color={colors?.[0]??'#e5d8bf'} />
    <Box at={[0, .88, .98]} size={[3.04, .052, .59]} color={colors?.[1]??(floor === 2 ? '#678273' : '#567183')} />
    </group>)}
    {state.cushion==='Ergonomic Bolster'?(twin?[-.83,.83]:[0]).map(x=>
     <mesh key={x} position={[x,.955,-.94]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.19,.19,twin?1.17:2.55,24]}/><meshStandardMaterial color={cream}/></mesh>):
     (twin?[-.83,.83]:[-.75,.75]).map((p) => <group key={p}>
      <Box at={[p, .87, -.998]} size={[king?1.29:1.17, king?.29:.192, king?.62:.58]} color={cream} />
      <Box at={[p, king?1.035:.934, -.79]} size={[.76, .172 + (pillow && p > 0 ? .16 : 0), .43]} color={pillow && p > 0 ? '#e6bc85' : linen} />
    </group>)}
  </group>;
}
function Sconce({ x, z, on,phone }: { phone?:React.ReactNode; x: number; z: number; on: boolean }) {
  return <group position={[x, 0, z]}>
    <Box at={[0, .36, 0]} size={[.7, .69, .64]} color={walnut} />
    <Box at={[0, .52, .32]} size={[.18, .04, .066]} color={bronze} />
    {phone??<><Tube at={[0, .824, 0]} size={[.06, .295, .061]} color={bronze} />
    <Tube at={[0, 1.05, 0]} size={[.423, .31, .38]} color={on ? '#ffdba2' : '#bba889'} glow={on ? .67 : 0} /></>}
  </group>;
}
function Screen({ on }: { on: boolean }) {
  const cursor=useRef<Group>(null);
  useFrame(({clock})=>{if(on&&cursor.current)cursor.current.position.z=.61*Math.sin(clock.elapsedTime*1.24);});
  return <group position={[-4.95, 0, -.14]}>
    <Box at={[-.17, .3, 0]} size={[.65, .55, 1.71]} color={walnut} />
    <Box at={[.05, 1.11, 0]} size={[.119, 1.04, 1.81]} color={dark} />
    <Box at={[.121, 1.11, 0]} size={[.017, .93, 1.69]} color={on ? '#335471' : '#181f25'} glow={on ? .66 : 0} />
    {on && <>
      <group ref={cursor}><Box at={[.146,.74,0]} size={[.028,.03,.31]} color="#ffe9b0" glow={.96}/></group>
      <Label text="AURELIA GRAND SAIGON · TV TẠI PHÒNG"  at={[.143, 1.24, 0]} width={1.48} height={.34} rotation={[0, Math.PI / 2, 0]} />
      {[-.54, 0, .54].map((z, i) => <Box key={z} at={[.143, .91, z]} size={[.024, .151, .39]} color={['#d1a972', '#72989d', '#95829e'][i]} glow={.33} />)}
    </>}
    <Box at={[.16, .595, -.32]} size={[.09, .036, .29]} color="#1c242a" />
  </group>;
}
function Wardrobe({ open }: { open: boolean }) {
  return <group position={[2.47, 0, .04]}>
    <Box at={[0, 1.01, .23]} size={[2.43, 2.02, .11]} color={walnut} />
    {[-1.19, 1.19].map((x) => <Box key={x} at={[x, 1, -.04]} size={[.09, 2.04, .56]} color={walnut} />)}
    {[.02, 1.96].map((y) => <Box key={y} at={[0, y, -.024]} size={[2.43, .09, .61]} color={walnut} />)}
    <Box at={[-.02, 1.73, -.07]} size={[2.31, .061, .061]} color={bronze} />
    {[-.61, .35, .73].map((x, i) => <group key={x} position={[x, 0, -.092]}>
      <Box at={[0, 1.054, 0]} size={[.37, .94, .16]} color={i ? '#f2e2ce' : '#aeb0a0'} />
      {[-.215, .215].map((side) => <Box key={side} at={[side, 1.27, .01]} size={[.151, .5, .14]} color="#e6dac7" rotation={[0, 0, side * .81]} />)}
      <Box at={[0, .96, .088]} size={[.39, .06, .046]} color="#d0beaa" />
    </group>)}
    {[-1, 1].map((side) => <Swing key={side} at={[side * 1.17, 0, -.338]} target={open ? -side * 1.34 : 0}>
      <Box at={[-side * .574, .99, 0]} size={[1.15, 1.95, .07]} color="#694633" />
      <Box at={[-side * .98, 1, -.055]} size={[.066, .26, .045]} color={bronze} />
    </Swing>)}
  </group>;
}
function Cup({ x, y, z, color = cream }: { x: number; y: number; z: number; color?: string }) {
  return <group position={[x, y, z]}>
    <Tube at={[0, .01, 0]} size={[.21, .05, .21]} color={color} />
    <Tube at={[0, .078, 0]} size={[.132, .119, .131]} color={color} />
    <Tube at={[0, .137, 0]} size={[.096, .014, .096]} color="#6a3e29" />
    <Orb at={[.083, .082, 0]} size={[.043, .071, .031]} color={color} />
  </group>;
}
function Minibar({ state }: { state: Snapshot }) {
  const { minibar, fridge, tea, espresso } = state.fixtures;
  return <group position={[-.08, 0, -.03]}>
    <Box at={[-.014, .41, .21]} size={[1.38, .82, .07]} color={walnut} />
    <Box at={[-.014, .85, -.05]} size={[1.45, .092, .59]} color={marble} />
    <Box at={[-.23, .26, -.05]} size={[.81, .04, .43]} color="#87634f" />
    <Box at={[.426, .41, -.06]} size={[.5, .72, .44]} color={fridge ? '#b6ccd0' : '#343d43'} />
    {fridge && <group>
      <Box at={[.425, .345, -.273]} size={[.46, .041, .056]} color="#f4f6ea" />
      {[.3, .48, .59].map((x, i) => <Tube key={x} at={[x, .485, -.294]} size={[.087, .23, .085]} color={i % 2 ? '#c79a65' : '#548eac'} />)}
      <Box at={[.426, .27, -.293]} size={[.31, .143, .123]} color="#668493" />
    </group>}
    <Swing at={[.668, 0, -.3]} target={fridge ? -1.46 : 0}>
      <Box at={[-.246, .422, 0]} size={[.489, .72, .069]} color="#37464e" />
      <Box at={[-.42, .61, -.048]} size={[.036, .19, .035]} color={bronze} />
    </Swing>
    <Swing at={[-.714, 0, -.312]} target={minibar ? 1.46 : 0}>
      <Box at={[.384, .416, 0]} size={[.767, .723, .068]} color={walnut} />
      <Box at={[.62, .58, -.047]} size={[.12, .045, .035]} color={bronze} />
    </Swing>
    {minibar && <>
      <Tube at={[-.53, .393, -.252]} size={[.118, .25, .123]} color="#7ca3a6" />
      <Box at={[-.37, .36, -.266]} size={[.175, .161, .103]} color="#a78459" />
      <Tube at={[-.119, .413, -.247]} size={[.114, .29, .106]} color="#b1a785" />
    </>}
    <Box at={[.45, 1.01, -.079]} size={[.406, .292, .276]} color="#1b2b36" />
    <Box at={[.44, 1.087, -.229]} size={[.392, .128, .046]} color={bronze} />
    <Orb at={[.547, 1.091, -.265]} size={[.042, .041, .025]} color={espresso ? '#a5df9b' : '#a67a5a'} glow={espresso ? .91 : 0} />
    {espresso && <Cup x={.44} y={.864} z={-.27} />}
    <Tube at={[-.355, .905, -.086]} size={[.513, .045, .341]} color={walnut} />
    <Orb at={[-.43, tea ? 1.07 : 1.018, -.12]} size={[.193, .18, .172]} color="#9daaa0" />
    <Tube at={[-.43, tea ? 1.187 : 1.113, -.12]} size={[.074, .069, .068]} color="#9daaa0" />
    <Cup x={-.2} y={.918} z={-.11} />
    <Tube at={[-.06, .923, .09]} size={[.299, .048, .219]} color={cream} />
    {[-.144, -.05, .042].map((x, i) => <Orb key={x} at={[x, .995, .088 + i % 2 * .031]} size={[.111, .106, .106]} color={['#ba8651', '#b77762', '#967f4a'][i]} />)}
  </group>;
}
function WaterFall({ at, height, spread = .12, count = 12 }: { at: [number,number,number]; height: number; spread?: number; count?: number }) {
  const drops = useRef<Group>(null);
  useFrame(({ clock }) => {
    drops.current?.children.forEach((drop,i) => {
      const t = (clock.elapsedTime * (1.5+i%4*.21) + i*.167) % 1;
      drop.position.set(Math.sin(i*2.4)*spread, -height*t, Math.cos(i*2.4)*spread);
    });
  });
  return <group ref={drops} position={at}>{Array.from({length:count},(_,i) => <Tube key={i} at={[0,0,0]} size={[.017,.105,.017]} color="#a6d9de" opacity={.66}/>)}</group>;
}
function Bathroom({ state }: { state: Snapshot }) {
  const { bathdoor, tap, shower, mirror } = state.fixtures;
  return <group>
    {state.fixtures['bath-light'] && <pointLight position={[4,2.12,-4.3]} color="#ffdfaf" intensity={7} distance={5}/>}
    <Box at={[4.15, .023, -4.56]} size={[3.15, .036, 4.01]} color="#c9c6bf" />
    <Box at={[2.57, 1.09, -4.58]} size={[.18, 2.19, 4.18]} color={marble} />
    <Box at={[5.71, 1.09, -4.51]} size={[.18, 2.18, 4.09]} color={marble} />
    <Box at={[4.14, 1.08, -6.58]} size={[3.2, 2.17, .17]} color={marble} />
    <Box at={[4.86, 1.08, -2.51]} size={[1.68, 2.18, .17]} color={marble} />
    <Swing at={[3.0, 0, -2.5]} target={bathdoor ? 1.47 : 0}>
      <Box at={[.64, 1.045, 0]} size={[1.25, 2.08, .085]} color="#96b4b8" opacity={.74} />
      <Box at={[1.08, 1.04, .072]} size={[.154, .066, .079]} color={bronze} />
    </Swing>
    <Box at={[4.99, .345, -5.54]} size={[1.25, .57, 1.83]} color={cream} />
    <Box at={[4.99, .633, -5.54]} size={[1.27, .119, 1.87]} color="#f5f3e7" />
    <Box at={[4.99, .702, -5.54]} size={[.97, .021, 1.56]} color={tap ? '#6fb9c0' : '#bebcb2'} glow={tap ? .24 : 0} />
    <Tube at={[5.02, .899, -6.32]} size={[.076, .37, .076]} color={bronze} />
    <Box at={[5.02, 1.051, -6.19]} size={[.073, .057, .314]} color={bronze} />
    {tap && <Tube at={[5.02, .88, -6.043]} size={[.05, .313, .045]} color="#8dc9d0" opacity={.69} />}
    <Box at={[4.89, .053, -3.52]} size={[1.37, .1, 1.28]} color="#b3b8ae" />
    <Box at={[4.22,1.02,-3.54]} size={[.045,1.94,1.24]} color={glass} opacity={shower?.35:.19}/>
    <Box at={[5.375, 1.02, -3.48]} size={[.05, 1.94, 1.17]} color={glass} opacity={.3} />
    <Tube at={[5.08, 1.68, -3.92]} size={[.047, .77, .055]} color={bronze} />
    <Tube at={[5.064, 2, -3.72]} size={[.36, .05, .36]} color={bronze} />
    <Swing at={[4.23,.07,-2.91]} target={shower ? 0 : -1.29}>
      <Box at={[.56,1,0]} size={[1.13,1.89,.043]} color={shower ? '#b6d0cc' : glass} opacity={shower ? .62 : .32}/>
      <Box at={[.56,.09,0]} size={[1.13,.043,.064]} color={bronze}/>
      <Box at={[1,.97,.06]} size={[.056,.29,.048]} color={bronze}/>
    </Swing>
    {shower && <>
      <WaterFall at={[5.064,1.97,-3.72]} height={1.87} spread={.19} count={19}/>
      {[0,1,2,3].map((i) => <Orb key={i} at={[4.8+(i%2)*.22,.27+i*.16,-3.68+i*.07]} size={[.72,.56,.62]} color="#dbe9de" opacity={.14}/>) }
    </>}
    <Box at={[2.96, .454, -4.65]} size={[.66, .83, 1.65]} color={walnut} />
    <group position={[3.81,0,-5.91]} rotation={[0,Math.PI/2,0]}>
      <Box at={[.35,.56,0]} size={[.21,.97,.55]} color="#fffdf8"/>
      <Tube at={[0,.245,0]} size={[.58,.45,.56]} color="#ffffff"/>
      <Tube at={[0,.49,0]} size={[.63,.045,.57]} color="#ffffff"/>
      <Tube at={[0,.52,0]} size={[.42,.025,.34]} color="#c2dce0"/>
      <Box at={[.35,1.058,0]} size={[.12,.035,.14]} color={bronze}/>
    </group>
    {[-5.4,-3.95].map(z=><Box key={z} at={[2.76,1.52,z]} size={[.04,1.04,.044]} color="#ffedbe" glow={.82}/>)}
    <Box at={[2.94, .88, -4.67]} size={[.72, .094, 1.71]} color={marble} />
    <Box at={[2.681, 1.52, -4.68]} size={[.065, 1.08, 1.63]} color={mirror ? '#ffe3a4' : '#8b8069'} glow={mirror ? .81 : 0} />
    <Box at={[2.724, 1.51, -4.68]} size={[.045, .95, 1.5]} color="#abc4c6" />
    {[-5.13, -4.22].map((z) => <group key={z} position={[2.97, 0, z]}>
      <Tube at={[0, .963, 0]} size={[.455, .113, .49]} color="#f3eee0" />
      <Tube at={[-.1, 1.064, -.18]} size={[.07, .214, .068]} color={bronze} />
    </group>)}
    {[-.2, 0, .2].map((p, i) => <Tube key={p} at={[2.84, 1.006, -5.35 + i * .125]} size={[.088, .144 + p * .23, .093]} color="#789d91" />)}
    {state.interaction === 'sink' && <WaterFall at={[3.02,1.1,-4.35]} height={.16} spread={.009} count={7}/>}
    <Box at={[2.74,1.31,-5.54]} size={[.08,.47,.39]} color="#ede0cc"/>
    {[0, 1, 2].map((i) => <Box key={i} at={[4.45, .33 + i * .097, -3.012]} size={[.48, .087, .29]} color={cream} />)}
    {[3.39, 3.65].map((x) => <Box key={x} at={[x, .055, -3.29]} size={[.158, .071, .348]} color={linen} />)}
  </group>;
}

export default function Suite({ floor, state,world }: {world:Journey; floor: Floor; state: Snapshot }) {
  const lit = state.fixtures.lamp !== false;
  return <>
    <FinishPlane kind="timber" area={[-1.93,-2.76,8.35,7.45]} y={.004}/>
    <group name={'suite/'+floor+'/millwork'}>
      {[-6.007,5.63].map((x,i)=><group key={x} position={[x,0,i?-.63:-2.66]}>
        <Box at={[0,.127,0]} size={[.083,.225,i?3.38:7.56]} color={walnut}/>
        <Box at={[0,.252,0]} size={[.085,.021,i?3.36:7.55]} color={bronze}/>
        <Box at={[0,2.052,0]} size={[.102,.078,i?3.39:7.55]} color={walnut}/>
        {[-1,0,1].map(k=><Box key={k} at={[0,1.147,k*(i?1.46:2.36)]} size={[.064,1.72,.048]} color={bronze}/>)}
      </group>)}
    </group>
    <Box at={[-6.13,(level(floor).height+2.1)/2,-2.66]} size={[.168,level(floor).height-2.1,7.62]} color={alabaster}/>
    <Box at={[5.75,(level(floor).height+2.05)/2,-2.66]} size={[.17,level(floor).height-2.05,7.62]} color={alabaster}/>
    {[-5.94,5.55].map(x=><Box key={x} at={[x,level(floor).height-.45,-2.66]} size={[.17,.064,7.56]} color={bronze}/>)}
    {[-4.7,-1.6,1.7,4.6].map(x=><group key={x}>
      {[-5.4,-.8].map(z=><Tube key={z} at={[x,level(floor).height-.26,z]} size={[.27,.064,.27]} color="#ffeaba" glow={.8}/>)}
    </group>)}
    <Box at={[-6.13, 1.05, -2.66]} size={[.168, 2.11, 7.62]} color={alabaster} />
    <Box at={[5.75, 1.02, -.63]} size={[.17, 2.05, 3.4]} color={alabaster} />
    <PanoramicWindow open={Boolean(state.fixtures.curtain)} floor={floor} />
    {state.pose==='rest'&&<group position={bedPlacement(floor).at} rotation={[0,bedPlacement(floor).yaw??0,0]} scale={bedPlacement(floor).scale}>
      <Box at={[0,.98,.55]} size={[1.92,.48,1.83]} color={linen}/>
      <Box at={[0,1.23,.87]} size={[1.94,.034,.37]} color={moss}/>
    </group>}
    <Bed state={state} twin={roomById(state.suiteId??'')?.bed==='Twin'} floor={floor} pillow={Boolean(state.fixtures.pillow)} />
    <Sconce x={-4.76} z={-4.9} on={lit} /><Sconce x={-.61} z={-4.9} on={lit} phone={<Handset state={state} world={world}/>}/>
    <SuiteService world={world} state={state}/>
    {lit && <pointLight position={[-4.76, 1.72, -4.26]} color="#ffc987" intensity={13} distance={8.5} />}
    <Box at={[-6.027, 1.72, -4.06]} size={[.094, 1.12, 1.51]} color={bronze} />
    <Box at={[-5.959, 1.72, -4.06]} size={[.047, .98, 1.37]} color="#536875" />
    <Orb at={[-5.928, 1.83, -4.28]} size={[.014, .37, .37]} color="#d6bd8a" />
    <Screen on={Boolean(state.fixtures.tv)} />
    <Box at={[-3.77, .372, -1.71]} size={[1.1, .61, .89]} color={slate} />
    <Box at={[-4.27, .68, -1.71]} size={[.31, .63, .89]} color={slate} />
    <Box at={[-3.92, .735, -1.51]} size={[.36, .39, .21]} color="#c5ad89" />
    <Tube at={[-2.62, .42, -1.31]} size={[.95, .12, .56]} color={walnut} />
    <Tube at={[-2.62, .22, -1.31]} size={[.12, .37, .12]} color={bronze} />
    <Box at={[1.55, .775, -5.86]} size={[1.56, .1, .64]} color={walnut} />
    {[.84, 2.25].map((x) => <Box key={x} at={[x, .385, -5.86]} size={[.098, .77, .62]} color={bronze} />)}
    <Box at={[1.52, .4, -5.28]} size={[.69, .49, .55]} color={moss} />
    <Box at={[1.52, .7, -5.04]} size={[.69, .5, .16]} color={moss} />
    <Box at={[1.21, .843, -5.87]} size={[.37, .059, .218]} color={linen} />
    <Box at={[4.21, .375, .148]} size={[1.05, .16, .41]} color={walnut} />
    {[-.42, .42].map((x) => <Box key={x} at={[4.21 + x, .2, .148]} size={[.075, .37, .41]} color={bronze} />)}
    <Wardrobe open={!state.observation&&Boolean(state.fixtures.wardrobe)} />
    <Minibar state={state} />
    <group visible={!state.observation}><Bathroom state={state} /></group>
    <Suspense fallback={null}>
      <Model model="lamproundfloor" at={[-5.57, 0, -1.31]} height={1.66} />
      <Model model="plantsmall2" at={[2.09, .83, -5.912]} height={.31} />
    </Suspense>
  </>;
}

