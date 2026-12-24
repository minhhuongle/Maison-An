import { Suspense, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group } from 'three';
import { storyBuilding as building } from './building';
import { finishes, Label } from './BuildingInterior';
import { Model, Orb, SoftBox as Box, Tube } from './Shapes';
import type { Journey, Snapshot } from './journey';
import TeaLounge from './TeaLounge';
import { poolDepth, poolSteps } from './interactions';

const { walnut, alabaster, bronze, cream, glass } = finishes;
const { rooftop } = building;

function Pool({ world, low }: { world: Journey; low: boolean }) {
  const waves = useRef<Group>(null);
  const wake = useRef<Group>(null);
  const mist = useRef<Group>(null);
  const [x, z, w, d] = rooftop.pool;
  useFrame(() => {
    if (!waves.current) return;
    const clock = world.seconds;
    if (mist.current) {
      const moving = world.get().water && world.actor.speed > .14;
      mist.current.visible = moving;
      if (moving) {
        mist.current.position.set(world.actor.at[0]-x,poolDepth.water,world.actor.at[1]-z);
        mist.current.rotation.y = world.actor.heading;
        mist.current.children.forEach((drop,i) => {
          const phase = (clock * 2.2 + i * .147) % 1, side = i % 2 ? 1 : -1;
          drop.position.set(side * (.15 + .28 * phase), .035 + Math.sin(phase * Math.PI) * .19, -.06 - phase * .25);
          drop.scale.setScalar((1 - phase) * .8 + .14);
        });
      }
    }
    if (wake.current) {
      wake.current.visible = world.get().water;
      wake.current.position.set(world.actor.at[0]-x,.07,world.actor.at[1]-z);
      wake.current.rotation.y = world.actor.heading;
      wake.current.children.forEach((mesh,i) => {
        const p = (clock * (world.actor.speed > .1 ? 1.4 : .64) + i * .33) % 1;
        mesh.position.z = -(world.actor.speed > .1 ? .27+p*.47 : .04);
        mesh.scale.setScalar(.52+p*.83);
      });
    }
    for (let i = 0; i < waves.current.children.length; i++) {
      const item = waves.current.children[i];
      item.position.x = ((i * .713) % (w - .5)) - (w - .5) / 2 + Math.sin(clock * .7 + i) * .14;
      item.position.z = ((i * .42) % (d - .28)) - (d - .28) / 2;
      item.scale.x = .59 + .31 * Math.sin(clock * .89 + i * .76);
    }
  });
  return <group position={[x, 0, z]}>
    <Box at={[0, -.84, 0]} size={[w + .13, .105, d + .13]} color="#528c8a" />
    <mesh position={[0, poolDepth.water, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, d]} />
      <meshPhysicalMaterial color="#4c9c9f" roughness={.23} metalness={.16} clearcoat={.54} transparent opacity={.78} depthWrite={false} />
    </mesh>
    <group ref={waves} position={[0, .066, 0]}>{Array.from({ length: low ? 11 : 22 }, (_, i) =>
      <Box key={i} at={[0, 0, 0]} size={[.57, .009, .021]} color={i % 4 ? '#8cbdba' : '#b2d6cd'} opacity={.41} />)}</group>
    <group ref={wake} visible={false}>{[0,1,2].map((i) => <mesh key={i} rotation={[-Math.PI/2,0,0]}>
      <ringGeometry args={[.26,.273,24]} /><meshBasicMaterial color="#b8e2df" opacity={.45-i*.1} transparent depthWrite={false}/>
    </mesh>)}</group>
    {!low && <group ref={mist} visible={false}>{Array.from({length:8},(_,i) =>
      <Orb key={i} at={[0,0,0]} size={[.055,.043,.055]} color="#bfe4de" opacity={.66}/>)}</group>}
    {[-1, 1].map((side) => <Box key={side} at={[0, .043, side * (d / 2 + .074)]} size={[w + .18, .085, .17]} color={side > 0 ? '#86c7c4' : alabaster} />)}
    <Box at={[w / 2 + .074, .044, 0]} size={[.164, .088, d + .26]} color={alabaster} />
    {[-.31, .31].map((q) => <group key={q} position={[rooftop.ladder[0] - x, 0, rooftop.ladder[1] - z + q]}>
      <Tube at={[-.12, .302, 0]} size={[.064, .61, .064]} color={bronze} />
      <Tube at={[.185, .185, 0]} size={[.064, .82, .064]} color={bronze} />
      <Box at={[.04, .59, 0]} size={[.354, .059, .065]} color={bronze} />
    </group>)}
    {poolSteps.map((step) => <Box key={step.y} at={[rooftop.ladder[0] - x + step.x,step.y,rooftop.ladder[1] - z]} size={[step.width,.074,.62]} color="#c1c9b2" />)}
  </group>;
}
function Canopy({ open }: { open: boolean }) {
  const top = useRef<Group>(null);
  useFrame((_, d) => {
    if (!top.current) return;
    const size = MathUtils.damp(top.current.scale.x, open ? .22 : 1, 7.5, Math.min(.18, d));
    top.current.scale.set(size, 1, size);
  });
  return <group position={[-6.32, 0, 3.07]}>
    <Tube at={[0, .87, 0]} size={[.061, 1.76, .061]} color={walnut} />
    <group ref={top} position={[0, 1.71, 0]}>
      <mesh position={[0, .12, 0]}><coneGeometry args={[1.08, .39, 8]} /><meshStandardMaterial color="#dccaac" side={2} /></mesh>
      <Tube at={[0, -.017, 0]} size={[2.15, .046, 2.15]} color={cream} />
    </group>
  </group>;
}
function Lounger({ x, z, rotation = 0 }: { x: number; z: number; rotation?: number }) {
  return <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
    <Box at={[0, .21, 0]} size={[1.54, .17, .6]} color={walnut} />
    <Box at={[0, .335, 0]} size={[1.41, .16, .56]} color="#e9d9bd" />
    <Box at={[-.55, .47, 0]} size={[.53, .153, .57]} color={cream} rotation={[0, 0, -.45]} />
    <Box at={[.43, .443, -.101]} size={[.32, .062, .31]} color="#789995" />
  </group>;
}
function Cabanas({ state }: { state: Snapshot }) {
  return <>
    <Lounger x={-6.91} z={3.28} /><Lounger x={-4.48} z={3.52} rotation={.15} /><Lounger x={-.82} z={4.08} />
    <Canopy open={Boolean(state.fixtures.umbrella)} />
    <group position={[-6.58, 0, .16]}>
      {[-1.46, 1.46].flatMap((x) => [-.64, .64].map((z) => <Box key={x + '/' + z} at={[x, 1, z]} size={[.071, 2.04, .075]} color={walnut} />))}
      <Box at={[0, 2.035, 0]} size={[3.09, .133, 1.43]} color="#d7c5a5" />
      {[-1.32, 1.32].map((x) => <Box key={x} at={[x, 1.21, -.13]} size={[.166, 1.52, .98]} color={cream} opacity={.75} />)}
      <Lounger x={-.42} z={0} />
      {state.poolItem?.served && <group position={[.81, .52, .24]}>
        <Box at={[0, -.05, 0]} size={[.64, .11, .45]} color={walnut} />
        <Box at={[0, .041, 0]} size={[.42, .072, .28]} color={state.poolItem.name === 'Khăn tắm' ? cream : '#84aaa6'} />
        <Label text={state.poolItem.name} at={[0, .13, .23]} width={.67} height={.121} />
      </group>}
      <Label text="CABANA HỒ BƠI" at={[0, 1.94, .762]} width={1.53} height={.18} />
    </group>
    <group position={[8.74, 0, .08]}>
      <Box at={[0, .52, 0]} size={[.69, 1.01, .72]} color={walnut} />
      <Box at={[0, 1, 0]} size={[.77, .112, .78]} color={alabaster} />
      <Label text="CỨU HỘ" at={[0, .85, .39]} width={.61} height={.19} />
      <Tube at={[.32, .92, .376]} size={[.37, .093, .37]} color="#bc5644" rotation={[Math.PI / 2, 0, 0]} />
    </group>
    <Box at={[-4.69, .47, 4.59]} size={[1.47, .83, .38]} color={walnut} />
    {[0, 1, 2].map((n) => <Box key={n} at={[-4.72, .94 + .094 * n, 4.57]} size={[.64, .085, .31]} color={cream} />)}
  </>;
}

export function DrinkGlass({ at, full = true, color = '#bf835b' }: { at: [number, number, number]; full?: boolean; color?: string }) {
  return <group position={at}>
    <Tube at={[0, .055, 0]} size={[.12, .105, .118]} color={glass} opacity={.46} />
    <Tube at={[0, .163, 0]} size={[.19, .172, .19]} color={glass} opacity={.43} />
    {full && <>
      <Tube at={[0, .135, 0]} size={[.156, .132, .15]} color={color} />
      <Tube at={[.042, .246, -.011]} size={[.015, .147, .014]} color={cream} rotation={[0, 0, -.23]} />
      <Orb at={[.073, .234, 0]} size={[.079, .067, .08]} color="#ddba6d" />
    </>}
  </group>;
}
function Bar({ state }: { state: Snapshot }) {
  const { drink } = state;
  return <group>
    <group position={[rooftop.bar[0], 0, rooftop.bar[1]]}>
      <Box at={[0, .48, 0]} size={[7.72, .96, 1.04]} color={walnut} />
      <Box at={[0, 1, 0]} size={[7.84, .105, 1.13]} color={alabaster} />
      <Box at={[0, .7, .532]} size={[7.58, .055, .075]} color={bronze} />
      {Array.from({ length: 22 }, (_, i) => <Box key={i} at={[-3.67 + i * .348, .47, .528]} size={[.067, .85, .04]} color={i % 4 ? '#77543d' : bronze} />)}
      <Label text="AURELIA · SKY BAR" at={[0, .61, .579]} width={2.46} height={.265} />
      <group position={[.938, 1.073, .384]} rotation={[-Math.PI / 2.7, 0, -.08]}>
        <Box at={[0, 0, 0]} size={[.5, .342, .041]} color={darkNavy} />
        <Label text="THỰC ĐƠN" at={[0, 0, .024]} width={.431} height={.286} />
      </group>
      {drink?.phase === 'ready' && <DrinkGlass at={[-.64, 1.064, .39]} color={drink.name.includes('Espresso') ? '#613d2c' : undefined} />}
      <Tube at={[-.38, 1.21, -.21]} size={[.189, .32, .189]} color={bronze} />
      <Tube at={[-.11, 1.083, -.05]} size={[.21, .055, .14]} color="#4f524f" />
      <DrinkGlass at={[.4, 1.05, -.17]} full={false} />
    </group>
    <group name="sky-bar/pergola" visible={!state.observation}>
      {[-7.66,-.35].map(x=><group key={x}>
        <Box at={[x,1.73,-3.07]} size={[.096,1.47,.096]} color={walnut}/>
        <Box at={[x,2.36,-4.12]} size={[.112,.115,2.51]} color={walnut}/>
      </group>)}
      {[-5.29,-3.06].map(z=><Box key={z} at={[-4,2.42,z]} size={[7.69,.14,.13]} color={bronze}/>)}
      <Box at={[-4,2.42,-2.64]} size={[7.69,.085,.088]} color={walnut}/>
      {Array.from({length:17},(_,i)=><Box key={i} at={[-7.65+i*.455,2.51,-3.97]} size={[.123,.086,2.98]} color={walnut}/>)}
    </group>
    <Box at={[-4.0, 1.16, -5.29]} size={[7.69, 2.32, .18]} color={walnut} />
    {[.59, 1.16, 1.74].map((y, row) => <group key={y} position={[-4.02, y, -5.08]}>
      <Box at={[0, .02, 0]} size={[7.4, .07, .44]} color={bronze} />
      {Array.from({ length: 13 }, (_, i) => <group key={i} position={[-3.37 + i * .558, 0, -.044]}>
        <Tube at={[0, .181, 0]} size={[.156, .31, .159]} color={['#92704f', '#527d72', '#94695f', '#a78c68'][(i + row) % 4]} />
        <Tube at={[0, .367, 0]} size={[.07, .119, .064]} color={bronze} />
        <Box at={[0, .18, .077]} size={[.114, .101, .04]} color={cream} />
      </group>)}
    </group>)}
    {[-7.14, -5.43, -2.2, -.94].map((x) => <group key={x}>
      <Tube at={[x, .34, -1.78]} size={[.085, .66, .085]} color={bronze} />
      <Tube at={[x, .653, -1.78]} size={[.48, .126, .48]} color="#746157" />
      <Tube at={[x,2.31,-2.64]} size={[.023,.19,.023]} color={bronze}/>
      <Tube at={[x, 2.05, -2.64]} size={[.27, .36, .28]} color="#ffd9a0" glow={.6} />
    </group>)}
    <group position={[-7.4, 0, 1.59]}>
      <Tube at={[0, .57, 0]} size={[1.24, .09, 1.02]} color={walnut} />
      <Tube at={[0, .28, 0]} size={[.086, .52, .086]} color={bronze} />
      {[-.87, .87].map((x) => <Box key={x} at={[x, .323, .082]} size={[.56, .39, .58]} color="#719084" />)}
    </group>
  </group>;
}
const darkNavy = '#152237';

function RooftopGarden() {
  return <Suspense fallback={null}>
    {rooftop.gardenPlanters.map(([x, z, w, d]) => <group key={x} position={[x, 0, z]}>
      <Box at={[0,.22,0]} size={[w,.44,d]} color="#b8a382" />
      <Box at={[0,.424,0]} size={[w - .1,.032,d - .09]} color="#594536" />
      {[-.55,0,.55].map((offset, i) =>
        <Model key={offset} model="plantsmall2" at={[offset,.44,0]} height={i === 1 ? 1.15 : .78} />)}
    </group>)}
    <Label text="Vườn sân thượng" at={[3.95,.31,-4.52]} width={1.2} height={.17} />
  </Suspense>;
}

export default function Rooftop({ world, state, low }: { world: Journey; state: Snapshot; low: boolean }) {
  return <>
    <Pool world={world} low={low} />
    <Cabanas state={state} />
    <Bar state={state} />
    <TeaLounge state={state} />
    <RooftopGarden />
    <Label text="HỒ BƠI VÔ CỰC" at={[3.32, .26, 4.75]} width={1.91} height={.23} />
    {[-9.61, 9.61].map((x) => <Box key={x} at={[x, .512, -.49]} size={[.046, 1.01, 10.1]} color={glass} opacity={.31} />)}
    <Box at={[0, .512, 4.94]} size={[19.3, 1.01, .043]} color={glass} opacity={.29} />
    {[-9.58, -5.81, -1.99, 1.99, 5.81, 9.58].map((x) => <group key={x}>
      <Tube at={[x, .456, 4.92]} size={[.056, .91, .056]} color={bronze} />
      {Math.abs(x) > 1.9 && <Box at={[x, .13, 4.65]} size={[.81, .22, .37]} color={alabaster} />}
    </group>)}
    <Suspense fallback={null}>{[-8.76,-7.61,-1.15,9.03].map((x) => <Model key={x} model="plantsmall2" at={[x, 0, x > 0 ? -6.65 : 4.43]} height={.9} />)}</Suspense>
  </>;
}

