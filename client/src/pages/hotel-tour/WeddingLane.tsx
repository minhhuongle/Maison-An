import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {Label} from './BuildingInterior';
import {level} from './building';
import {Chibi} from './Shapes';
import {SetPieces,type Pieces} from './SetPieces';
import type {Journey} from './journey';
import {eventGuest,weddingRun} from './hospitalityRoutes';
const gold='#d7af66',wine='#832041',cream='#fff2d4';
function approach(p:Pieces){
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>p.add('box',[x,y,z],[w,h,d],c);
 for(const [x,z,w,d,y] of [[12.08,2,2.73,1.64,.177],[11.7,-3.31,1.64,9.05,.18],[9.1,-8.58,6.85,1.64,.183],[16.81,2,3.46,1.64,.093]]){
  box(x,y,z,w,.018,d,wine);
  for(const k of [-1,1])box(x+(w<d?k*.76:0),y+.012,z+(w>d?k*.76:0),w<d?.044:w,.006,w>d?.044:d,gold);
 }
 for(let i=0;i<3;i++){
  const x=13.59+.59*i,y=.163-i*.032;
  box(x,y*.5,2,.61,y,2.14,cream);
  box(x,y+.013,2,.6,.022,1.64,wine);
  box(x+.26,y+.027,2,.054,.009,1.64,gold);
 }
 for(const k of [-1,1]){
  box(13.16,1.52,2+k*1.08,.21,3.02,.14,gold);
  for(const x of [15.44,17.62]){
   const z=2+k*1.16;
   p.add('drum',[x,.55,z],[.21,1.02,.21],gold);
   p.ball(x,1.24,z,.7,'#306954');
   for(let j=0;j<9;j++)p.ball(x+.25*Math.sin(j*2.4),1.36+.16*Math.sin(j*2),z+.24*Math.cos(j*2.4),.23,j%2?'#e79495':cream);
   p.ball(x,1.71,z,.22,'#ffe28a',true);
  }
  for(const z of [.18,-2.69,-5.63]){
   const x=11.7+k*1.04;
   box(x,.64,z,.17,1.02,.17,gold);
   p.ball(x,1.29,z,.46,'#f7c0b4');
   for(const j of [-1,0,1])p.ball(x+.15*j,1.43,z,.15,cream,true);
   box(12.97,2.06,z,.12,.67,.18,gold);
   p.ball(12.85,2.16,z,.29,'#fff5bb',true);
  }
 }
 box(13.15,2.86,2,.29,.29,2.27,gold);
 box(16.5,1.05,4.17,.115,1.57,2.02,gold);
 box(16.5,.26,4.17,.77,.21,.73,wine);
}
export function EventVisitor({world,upstairs=false}:{world:Journey;upstairs?:boolean}){
 const body=useRef<Group>(null),walk=useRef(false);
 useFrame(()=>{
  const r=weddingRun(world.estate,world.venueMinute),g=body.current!;
  if(!r){g.visible=false;return;}
  const pos=eventGuest(r.time,r.hall);
  g.visible=pos.visible&&upstairs===(pos.lift>=.5);
  if(!g.visible)return;
  g.position.set(pos.x,.188+pos.lift*(level(7).elevation-level(1).elevation)-(upstairs?level(7).elevation:0)-Math.min(.088,Math.max(0,(pos.x-13.45)*.047)),pos.z);
  g.rotation.y=pos.yaw;walk.current=pos.walking;
 });
 return <group ref={body} scale={.82} name="event-invitation"><Chibi role="guest" styleId={7} outfit="formal" motion={()=>walk.current}/></group>
}
export function WeddingLane({world}:{world:Journey}){
 const wings=useRef<Group>(null),greet=useRef(false);
 useFrame((_,dt)=>{
  const r=weddingRun(world.estate,world.venueMinute),p=world.actor.at;
  greet.current=!!(r&&eventGuest(r.time,r.hall).open)||world.get().floor===1&&Math.hypot(p[0]-13.12,p[1]-2)<2.34;
  wings.current!.children.forEach((o,i)=>o.position.z+=((i?1:-1)*(greet.current?1.5:.5)-o.position.z)*Math.min(1,dt*9));
 });
 return <group name="side-portal">
  <SetPieces name="event-carpet" build={approach}/>
  <group position={[13.1,0,2]} ref={wings}>
   {[-1,1].map(k=><group key={k} position={[0,0,.5*k]}>
    <mesh position={[0,1.42,0]}><boxGeometry args={[.075,2.53,.99]}/><meshStandardMaterial color="#88c7cc" transparent opacity={.33} depthWrite={false}/></mesh>
    <mesh position={[0,1.44,-.47*k]}><boxGeometry args={[.12,2.59,.059]}/><meshStandardMaterial color={gold}/></mesh>
   </group>)}
  </group>
  <mesh position={[13.28,1.46,2]} onClick={e=>{if(e.delta<6){e.stopPropagation();world.weddingPassage()}}}>
   <boxGeometry args={[.24,2.77,2.1]}/><meshBasicMaterial visible={false}/>
  </mesh>
  <Label text="TIỆC CƯỚI HOÀNG GIA" at={[13.35,2.95,2]} rotation={[0,Math.PI/2,0]} width={3.23} height={.46}/>
  <Label text="Tiệc cưới Hoàng Gia — Tầng 3" at={[11.72,2.38,-7.24]} width={3.14} height={.44}/>
  <Label text="Chào mừng quý khách" at={[16.57,1.36,4.17]} rotation={[0,Math.PI/2,0]} width={1.97} height={.45}/>
  <Label text="AURELIA GRAND SAIGON · T3" at={[16.57,.91,4.17]} rotation={[0,Math.PI/2,0]} width={1.97} height={.45}/>
  <group position={[14.68,.141,.71]} scale={.82} rotation={[0,.85,0]}>
   <Chibi role="desk" bow={()=>greet.current} gesture={()=>greet.current?'greet':undefined}/>
   <Label text="Lễ tân sự kiện" at={[0,2.19,0]} width={1.73} height={.34}/>
  </group>
  <EventVisitor world={world}/>
 </group>
}
