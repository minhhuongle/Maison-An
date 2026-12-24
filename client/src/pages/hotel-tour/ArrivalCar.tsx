import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import type {Journey} from './journey';
import {SoftBox as Box} from './Shapes';

// A continuous lane. Hold at the curb before leaving, and yield to the player.
export function ArrivalCar({world}:{world:Journey}){
  const body=useRef<Group>(null),wheels=useRef<Group>(null),timer=useRef(0);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  useFrame((_,dt)=>{
    if(!body.current||!wheels.current||reduced||world.paused)return;
    const x=body.current.position.x,[px,pz]=world.actor.at;
    // Stop beside the carpet. Yield before the crossing, never park on a pedestrian.
    if(world.get().stage==='arrival'&&Math.abs(pz-body.current.position.z)<3.65&&x-px>1.7&&x-px<2.78)return;
    const t=timer.current=(timer.current+Math.min(dt,.1))%22;
    const stop=3.05;
    const next=t<9?stop+(16-stop)*(1-t/9)**1.35:t<13?stop:stop-(16+stop)*((t-13)/9)**1.35;
    // Bend out around the fountain after passing the parked saloon.
    const bend=Math.min(1,Math.max(0,(-next-4.77)/2.67));
    body.current.position.set(next,.052,9.46+1.03*bend*bend*(3-2*bend));
    body.current.rotation.y=Math.PI+Math.atan(6*1.03*bend*(1-bend)/2.67);
    for(const wheel of wheels.current.children)wheel.rotation.z+=(next-x)/.214;
  });
  return <group name="arrival-car" ref={body} rotation={[0,Math.PI,0]} position={[reduced?2.6:16,.052,9.46]}>
    <Box at={[0,.42,0]} size={[2.27,.46,1.03]} color="#fffefa"/>
    <Box at={[-.17,.86,0]} size={[1.62,.5,.955]} color="#253644"/>
    <Box at={[-.17,1.135,0]} size={[1.69,.09,1]} color="#fffefa"/>
    <Box at={[1.14,.4,0]} size={[.046,.2,.89]} color="#1c2d33"/>
    {[-1,1].map(z=><group key={z}>
      <Box at={[-.33,.9,z*.487]} size={[.082,.49,.035]} color="#0e1925"/>
      <Box at={[.49,.72,z*.544]} size={[.16,.11,.126]} color="#fffefa"/>
      <Box at={[1.17,.52,z*.31]} size={[.043,.121,.23]} color="#fff4bc" glow={.84}/>
      <Box at={[-1.14,.52,z*.39]} size={[.04,.2,.113]} color="#bd422f" glow={.43}/>
    </group>)}
    <group ref={wheels}>{[-.72,.72].flatMap(x=>[-.49,.49].map(z=><group key={x+'-'+z} position={[x,.214,z]}>
      <mesh rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.214,.214,.154,14]}/><meshStandardMaterial color="#1f2630"/></mesh>
      {[0,1,2].map(i=><group key={i} rotation={[0,0,i*Math.PI/3]}><Box at={[0,0,0]} size={[.26,.05,.16]} color="#adaea8"/></group>)}
    </group>))}</group>
  </group>;
}
