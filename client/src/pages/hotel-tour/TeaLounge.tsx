import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group } from 'three';
import { useLandingLanguage } from '../../i18n/LandingLanguageContext';
import { Label } from './BuildingInterior';
import { Chibi, Orb, SoftBox as Box, Tube } from './Shapes';
import { storyBuilding } from './building';
import type { Snapshot } from './journey';

const { table, seat, host, service } = storyBuilding.rooftop.tea;
const brass = '#ac8547', wood = '#674939', linen = '#f6e6c8', porcelain = '#fff2d7', green = '#638278';

function Cup({ x, z, full }: { x: number; z: number; full?: boolean }) {
  return <group position={[x, 0, z]}>
    <Tube at={[0, .017, 0]} size={[.235, .026, .235]} color="#dfcb9f" />
    <Tube at={[0, .068, 0]} size={[.155, .103, .139]} color={porcelain} />
    <mesh position={[.086, .07, 0]}><torusGeometry args={[.035, .009, 6, 12]} /><meshStandardMaterial color={porcelain} /></mesh>
    {full && <Tube at={[0, .123, 0]} size={[.118, .01, .101]} color="#ab6329" />}
  </group>;
}

function Teapot() {
  return <>
    <Orb at={[0, .098, 0]} size={[.235, .152, .218]} color={porcelain} />
    <Tube at={[0, .184, 0]} size={[.166, .037, .148]} color={linen} />
    <Orb at={[0, .207, 0]} size={[.046, .034, .047]} color={brass} />
    <mesh position={[-.121, .108, 0]}><torusGeometry args={[.06, .015, 6, 16]} /><meshStandardMaterial color={porcelain} /></mesh>
    <Tube at={[.132, .12, 0]} size={[.044, .14, .044]} color={porcelain} rotation={[0,0,-.78]} />
  </>;
}

function PastryStand({ selection }: { selection?: string }) {
  const isMacaron = selection === 'Macaron', isSandwich = selection === 'Sandwich nhỏ';
  return <>
    <Tube at={[0,.211,0]} size={[.025,.426,.025]} color={brass} />
    <Orb at={[0,.439,0]} size={[.051,.043,.051]} color={brass} />
    {[.055,.19,.315].map((y, tier) => <group key={y} position={[0,y,0]}>
      <Tube at={[0,0,0]} size={[.35 - tier * .068,.022,.35 - tier * .068]} color={porcelain} />
      {[-1,1].map((side) => <group key={side} position={[side * (.072 - tier * .013),.039,0]}>
        {(tier === 2 || isMacaron) ?
          <><Tube at={[0,0,0]} size={[.076,.047,.072]} color={side < 0 ? '#d19da6' : '#aac08a'} />
            <Tube at={[0,0,0]} size={[.075,.013,.071]} color="#fff1ce" /></> :
          <><Box at={[0,.006,0]} size={[.085,.052,.072]} color={tier === 1 && !isSandwich ? '#b67a45' : '#ded1a9'} rotation={[0,side * .16,0]} />
            <Box at={[0,.012,.003]} size={[.084,.012,.072]} color={tier === 1 && !isSandwich ? '#f1cf8f' : '#8d9e61'} /></>}
      </group>)}
    </group>)}
  </>;
}

function Tray({ selection }: { selection?: string }) {
  return <><Box at={[0,.009,0]} size={[.65,.023,.39]} color={brass} />
    <group position={[-.135,.023,0]}><PastryStand selection={selection} /></group>
    <Cup x={.174} z={.045} full />
  </>;
}

function Service({ state }: { state: Snapshot }) {
  const staff = useRef<Group>(null), pot = useRef<Group>(null), stream = useRef<Group>(null);
  const order = state.teaOrder, phase = order?.phase;
  useFrame((_, delta) => {
    if (staff.current) {
      const delivering = phase === 'serving' || phase === 'pouring';
      const [x, z] = delivering ? service : host;
      staff.current.position.x = MathUtils.damp(staff.current.position.x, x, 2.8, delta);
      staff.current.position.z = MathUtils.damp(staff.current.position.z, z, 2.8, delta);
      staff.current.rotation.y = MathUtils.damp(staff.current.rotation.y, delivering ? -Math.PI / 2 : 0, 4, delta);
    }
    if (pot.current) pot.current.rotation.z = MathUtils.damp(pot.current.rotation.z, phase === 'pouring' ? -.78 : 0, 5, delta);
    if (stream.current) stream.current.scale.y = MathUtils.damp(stream.current.scale.y, phase === 'pouring' ? 1 : 0, 8, delta);
  });
  return <>
    <group ref={staff} position={[host[0], 0, host[1]]} scale={.84}>
      <Chibi role="attendant" motion={() => phase === 'serving'} gesture={() => phase === 'serving' ? 'carry' :
        phase === 'pouring' ? 'mix' : state.panel === 'tea-host' ? 'greet' : undefined}>
        {phase === 'serving' && <group position={[0,1.016,.48]}><Tray selection={order?.pastry} /></group>}
      </Chibi>
    </group>
    {(phase === 'pouring' || phase === 'served') && <group position={[table[0] + .12, .756, table[1]]}>
      <group position={[-.05, 0, -.12]}><Tray selection={order?.pastry} /></group>
      <Cup x={.29} z={.11} full={phase === 'served'} />
      <group ref={pot} position={[.149, phase === 'pouring' ? .21 : .012,.105]}><Teapot /></group>
      <group ref={stream} position={[.273,.13,.105]} scale={[1,0,1]}>
        <Tube at={[0,.103,0]} size={[.019,.205,.019]} color="#a66731" rotation={[0,0,.10]} />
      </group>
    </group>}
  </>;
}

function ChairsAndParasol() {
  return <>
    <group position={[seat[0], 0, seat[1]]}>
      <Box at={[0,.36,0]} size={[.64,.17,.57]} color={green} />
      <Box at={[0,.64,.236]} size={[.64,.52,.115]} color={wood} />
      <Box at={[0,.65,.162]} size={[.51,.38,.09]} color={green} />
      {[-.25,.25].flatMap((x) => [-.22,.22].map((z) => <Box key={x + '/' + z} at={[x,.19,z]} size={[.054,.37,.054]} color={wood} />))}
    </group>
    <group position={[table[0],0,-2.18]}>
      <Box at={[0,.23,0]} size={[1.8,.39,.52]} color={wood} />
      <Box at={[0,.43,0]} size={[1.74,.15,.5]} color="#b4b8a1" />
      <Box at={[0,.66,-.21]} size={[1.78,.44,.19]} color={green} />
      {[-.52,.52].map((x) => <Box key={x} at={[x,.61,-.12]} size={[.37,.31,.15]} color={linen} />)}
    </group>
    <group position={[1.63,0,-1.56]}>
      <Tube at={[0,1.08,0]} size={[.06,2.16,.06]} color={wood} />
      <mesh position={[0,2.18,0]}><coneGeometry args={[.93,.37,8]} /><meshStandardMaterial color={linen} /></mesh>
      <Tube at={[0,.57,0]} size={[.81,.095,.72]} color={wood} />
      <Box at={[-.58,.34,0]} size={[.36,.17,.48]} color={green} />
      <Box at={[0,.34,-.57]} size={[.46,.17,.36]} color={green} />
    </group>
  </>;
}

export default function TeaLounge({ state }: { state: Snapshot }) {
  const { t } = useLandingLanguage();
  return <>
    <Box at={[table[0],.045,table[1]]} size={[4.69,.035,2.46]} color="#d9b98e" />
    <Box at={[table[0],.704,table[1]]} size={[1.45,.091,.65]} color={wood} />
    {[-.57,.57].map((x) => <Box key={x} at={[table[0]+x,.34,table[1]]} size={[.085,.65,.5]} color={brass} />)}
    <ChairsAndParasol />
    <group position={[table[0] - .36,.805,table[1] + .215]} rotation={[-.59,0,0]}>
      <Box at={[0,0,0]} size={[.35,.21,.032]} color="#263a37" />
      <Label text={t('Thực đơn trà')} at={[0,0,.023]} width={.29} height={.15} />
    </group>
    <group position={[table[0] - .52,.748,table[1] - .126]}>
      <Tube at={[0,.075,0]} size={[.102,.151,.102]} color={porcelain} />
      {[-.048,0,.058].map((x,i) => <Orb key={x} at={[x,.18 + i * .019,.011]} size={[.075,.064,.07]} color={i % 2 ? '#eed6a3' : '#c48787'} />)}
    </group>
    <Label text={t('Phòng trà Aurelia')} at={[table[0],.91,-2.445]} width={1.7} height={.23} />
    <Service state={state} />
  </>;
}
