import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { MathUtils } from 'three';
import type { Journey, Snapshot } from '../journey';
import { Orb, SoftBox as Box } from '../Shapes';

export default function ManagerBody({ world, state }: { world: Journey; state: Snapshot }) {
  const rig = useRef<Group>(null), hands = useRef<Group>(null), legs = useRef<Group>(null), phone = useRef<Group>(null);
  const support=useRef<Group>(null);
  const blend = useRef(0);
  useFrame(({camera}, delta) => {
    if (!rig.current || !hands.current || !legs.current || !phone.current || !support.current) return;
    const { actor } = world, lifted = state.surface === 'phone', reach = state.action === 'OPEN_DOOR' || state.pose === 'press';
    blend.current = MathUtils.lerp(blend.current, lifted ? 1 : 0, 1 - Math.exp(-delta * 9));
    rig.current.position.copy(camera.position);
    rig.current.quaternion.copy(camera.quaternion);
    const sway = world.managementBob && actor.speed ? Math.sin(world.seconds * 11) * .014 : 0;
    const rest=world.seated?-.40:-.61;
    hands.current.position.set(.28 + sway, rest + blend.current * .30 + (reach ? .29 : 0), -.73 + blend.current * .06);
    hands.current.rotation.x = -.22 - blend.current * .27 - (reach ? .54 : 0);
    support.current.position.set(-.29-sway,rest-.035+blend.current*.28,-.77);
    support.current.rotation.x=-.38-blend.current*.23;
    support.current.rotation.z=.14+blend.current*.3;
    phone.current.visible = blend.current > .09;
    phone.current.scale.setScalar(Math.min(1, blend.current * 1.4));
    legs.current.position.set(actor.at[0], actor.y, actor.at[1]);
    legs.current.rotation.y = actor.look;
    legs.current.visible = !state.observation&&actor.pitch < -.19 && !world.seated;
  });
  return <>
    <group ref={legs} visible={!state.observation}>
      {[-.115,.115].map((x) => <group key={x} position={[x,0,0]}>
        <Box at={[0,.28,0]} size={[.18,.52,.19]} color="#253249" />
        <Box at={[0,.068,.06]} size={[.18,.125,.29]} color="#272831" />
      </group>)}
    </group>
    <group ref={rig} visible={!state.observation}>
      <group ref={support}>
        <Box at={[0,-.15,0]} size={[.147,.31,.15]} color="#26344b"/>
        <Box at={[0,-.02,0]} size={[.141,.052,.14]} color="#f4e7d4"/>
        <Orb at={[0,.059,0]} size={[.134,.169,.12]} color="#e5af89"/>
      </group>
      <group ref={hands}>
        <Box at={[.015,-.16,.01]} size={[.15,.32,.16]} color="#26344b"/>
        <Box at={[.015,-.022,.012]} size={[.145,.055,.14]} color="#f4e7d4"/>
        <Orb at={[.017,.075,.005]} size={[.14,.19,.13]} color="#e5af89"/>
        <Box at={[-.038,-.035,-.069]} size={[.065,.052,.023]} color="#b8860b"/>
        {state.action === 'DRINK' && <Box at={[.015,.18,0]} size={[.105,.122,.10]} color="#eee4ce"/>}
        {state.pose==='press' && state.staffPhase==='CALLED' && <Box at={[.015,.18,-.026]} size={[.14,.087,.014]} color="#c69b4c"/>}
        <group ref={phone} position={[0,.135,-.045]} rotation={[-.22,0,.09]}>
          <Box at={[0,0,0]} size={[.22,.342,.039]} color="#b59350"/>
          <Box at={[0,0,.022]} size={[.20,.317,.012]} color="#12243c" glow={.36}/>
          <Box at={[0,-.133,.031]} size={[.089,.008,.003]} color="#e6c582" glow={.45}/>
        </group>
      </group>
    </group>
  </>;
}
