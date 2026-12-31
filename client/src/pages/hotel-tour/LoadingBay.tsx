import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {Chibi,SoftBox as Box} from './Shapes';
import {Label} from './BuildingInterior';
import type {Journey} from './journey';

export function LoadingBay({world}:{world:Journey}){
 const gate=useRef<Group>(null),van=useRef<Group>(null),cart=useRef<Group>(null);
 useFrame(()=>{
  const d=world.delivery;
  if(gate.current)gate.current.position.z=-8.95-2.04*(d?.door??0);
  if(van.current)van.current.position.x=d?.van??23;
  if(cart.current){
    cart.current.visible=!!d&&d.phase!=='approach'&&d.active&&d.y<2.5;
    if(d){
      cart.current.position.set(d.cart[0],d.y+.04+Math.min(0,(13.12-d.cart[0])*.13),d.cart[1]);
      cart.current.rotation.y=d.phase==='load'||d.phase==='close'?Math.PI:-Math.PI/2;
    }
  }
 });
 return <>
   <Box at={[17.86,-.44,-9]} size={[9.48,.26,6.85]} color="#77756c"/>
   <group position={[14.35,-.17,-8.95]} rotation={[0,0,-.13]}>
     <Box at={[0,0,0]} size={[2.48,.09,1.75]} color="#a79678"/>
   </group>
   <Box at={[12.72,.48,-10.56]} size={[.56,.94,.7]} color="#705037"/>
   <Box at={[13.12,2.98,-8.95]} size={[.16,1.34,2.15]} color="#e1cfb3"/>
   <group ref={gate} position={[13.12,0,-8.95]}>
     <Box at={[0,1.14,0]} size={[.13,2.31,2.08]} color="#456066"/>
     <Label text="NHẬN HÀNG" at={[-.08,1.57,0]} rotation={[0,-Math.PI/2,0]} width={1.4} height={.29}/>
   </group>
   <Box at={[13,1.18,-7.79]} size={[.19,.47,.28]} color="#17384a"/>
   <group ref={van} position={[23,0,-9.4]}>
     <Box at={[0,1,0]} size={[2.6,2,2.03]} color="#efebda"/>
     <Box at={[-1.77,.83,0]} size={[1.14,1.56,1.92]} color="#284653"/>
     {[-1.58,.78].flatMap(x=>[-1,1].map(z=><mesh key={x+':'+z} position={[x,.04,z*.95]} rotation={[Math.PI/2,0,0]}>
       <cylinderGeometry args={[.36,.36,.2,12]}/><meshStandardMaterial color="#22242d"/></mesh>))}
   </group>
   <group ref={cart} visible={false}>
     <Box at={[0,.18,0]} size={[.79,.09,.86]} color="#4f5655"/>
     <Box at={[0,.53,0]} size={[.65,.64,.72]} color="#c9a777"/>
     <Box at={[0,.86,0]} size={[.09,.018,.72]} color="#876b45"/>
     {[-1,1].flatMap(x=>[-1,1].map(z=><Box key={x+':'+z} at={[x*.29,.075,z*.29]} size={[.11,.15,.16]} color="#303331"/>))}
     <group position={[0,0,-.72]} scale={.7}>
       <Chibi role="technician" shadow={false} motion={()=>!!world.delivery&&!world.delivery.blocked&&['scan','ramp','load'].includes(world.delivery.phase)}/>
     </group>
   </group>
 </>;
}
