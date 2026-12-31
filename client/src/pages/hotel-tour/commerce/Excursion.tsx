import {useEffect,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {level,storyBuilding as b,type Floor,type XY} from '../building';
import {roomById,spineZ} from '../pa01';
import {Chibi} from '../Shapes';
import type {Journey} from '../journey';
import type {Motion} from '../animation';
import type {Visit} from './arrivals';
import {poolDepth} from '../interactions';
import {restPoint} from './guestRoom';

const lift=b.lift.hall;
type Frame={at:number;point:XY;action?:Motion;wet?:boolean;y?:number;yaw?:number};
const walk:Motion={state:'WALK',speed:1},rest:Motion={state:'IDLE'};
export function itinerary(v:Visit,winter:boolean){
 const {slot:i,wedding}=v.excursion!,r=roomById(v.room!)!;
 const path:Frame[]=[];
 const key=(at:number,point:XY,action?:Motion,wet=false,y=0,yaw?:number)=>path.push({at,point,action,wet,y,yaw});
 const entry:XY=[r.x,r.door[1]+r.side*.84];
 const start:XY=restPoint(v)?.at??entry;
 key(0,start);key(.7,entry);key(1,r.approach);key(1.25,[r.x,spineZ(r.floor)]);
 key(2,lift);key(2.35,b.lift.cabin);key(3.65,b.lift.cabin);key(4,lift);
 if(wedding){
  const x=i%2?5.78:-5.78;
  key(5,[x,-8.8]);key(6,[x,-6.5]);key(7,[x,-2+i*.65],{state:'TALK'});
  key(14,[x,-2+i*.65]);key(15,[x,-7.8]);key(16,lift);
 }else{
  const bar:XY=[[-7.14,-5.43,-2.2,-.94][i],-1.44];
  if(winter){
   const rail:XY=[12.08,-4+i*1.78];
   key(4.6,[11.44,-8.5]);key(5.7,rail,rest,false,0,Math.PI/2);
   key(8,rail);key(8.8,[11.6,-6.51]);key(10,[-8.52,-6.51]);key(11,[-8.52,-.62]);
  }else{
   const locker:XY=[i%2?10.87:6.99,-21.56];
   const chair:XY=[b.rooftop.chairs[i*2],1.38];
   const deck=b.rooftop.deck;
   key(4.4,[11.82,-9]);key(5,[11.82,-20.1]);key(5.34,[locker[0],-20.1]);key(5.5,locker,rest);
   key(5.9,locker,walk,true);key(6.1,[locker[0],-20.1],walk,true);key(6.5,[11.82,-20.1],walk,true);
   key(7,[11.82,-6.47],walk,true);key(7.8,[-8.66,-6.47],walk,true);
   key(8.25,[-8.66,-.49],walk,true);key(8.8,[chair[0],.08],walk,true);
   key(9,chair,{state:'SITTING',seat:'sunbathe',progress:1},true,.23,0);
   key(10,chair,walk,true);key(10.18,[chair[0],.09],walk,true);
   key(10.7,[-11.02,.09],walk,true);key(11,deck,walk,true);
   const swim:Motion={state:'SWIM',speed:1};
   const lane=3.2+i*.61;
   key(11.26,[-9.35,lane],swim,true,poolDepth.floating);
   key(12.15,[7.6,lane],swim,true,poolDepth.floating);
   key(13,[-9.35,lane],walk,true,poolDepth.floating);key(13.25,deck,walk,true);
   key(13.5,[-11.04,-.49],walk,true);key(13.66,[-8.54,-.49],walk,true);
   key(14,[-8.54,-6.47],walk,true);key(14.5,[11.82,-6.47],walk,true);
   key(14.9,[11.82,-20.1],walk,true);key(15.1,[locker[0],-20.1],walk,true);
   key(15.2,locker,rest,true);key(15.54,locker);key(15.7,[locker[0],-20.1]);key(15.9,[11.82,-20.1]);
   key(16.4,[11.82,-6.47]);key(17,[-8.52,-6.47]);key(17.4,[-8.52,-.62]);
  }
  const barStart=winter?12:18;
  key(barStart,bar,{state:'DRINK',speed:1},false,0,Math.PI);
  key(19.65,bar);key(20,[-8.49,-.68]);key(20.5,[-8.49,-7.41]);key(21.27,[lift[0],-7.41]);key(21.5,lift);
 }
 const finish=wedding?16:21.5;
 key(finish+.35,b.lift.cabin);key(finish+1.65,b.lift.cabin);key(finish+2,lift);
 key(finish+2.75,[r.x,spineZ(r.floor)]);key(finish+3,r.approach);key(finish+3.3,entry);key(finish+4,start);
 return {path,finish,from:r.floor,to:(wedding?7:5) as Floor};
}
export function Excursion({world,floor,v,now}:{world:Journey;floor:Floor;v:Visit;now:number}){
 const {start}=v.excursion!,winter=world.season==='Đông'||world.coldVisits.has(v.id);
 const {path,finish,from,to}=itinerary(v,winter);
 const ref=useRef<Group>(null),progress=useRef(now-start),pose=useRef<Motion>(rest);
 useEffect(()=>()=>{if(world.visitCabin?.id===v.id)world.visitCabin=undefined;},[world,v.id]);
 const active=now-start;
 const wet=!winter&&!v.excursion!.wedding&&active>=6&&active<16;
 useFrame((_,dt)=>{
  const group=ref.current!;
  const t=progress.current=Math.max(active,Math.min(active+.999,progress.current+dt*world.visitRate/2));
  const ride=Math.max(0,Math.min(1,(t-2.35)/1.3,(finish+1.65-t)/1.3));
  const elevation=level(from).elevation+(level(to).elevation-level(from).elevation)*ride;
  const edge=Math.min(Math.abs(t-3),Math.abs(t-finish-1));
  if(edge<1&&world.get().lift.phase==='idle'&&(!world.visitCabin||world.visitCabin.id===v.id)){
   const pose=world.visitCabin??={id:v.id,y:elevation,open:0};
   pose.y=elevation;pose.open=Math.min(1,Math.max(0,(edge-.65)/.12),(1-edge)/.1);
  }else if(world.visitCabin?.id===v.id)world.visitCabin=undefined;
  group.visible=floor===(t<3||t>=finish+1?from:to);
  if(!group.visible)return;
  const idx=path.findIndex(f=>f.at>t);
  if(idx<1){group.visible=false;return;}
  const a=path[idx-1],b=path[idx],u=(t-a.at)/(b.at-a.at);
  const dx=b.point[0]-a.point[0],dz=b.point[1]-a.point[1];
  const height=elevation-level(floor).elevation;
  group.position.set(a.point[0]+dx*u,height+.048+(a.y??0)*(1-u)+(b.y??0)*u,a.point[1]+dz*u);
  group.rotation.y=a.yaw??Math.atan2(dx,dz);
  pose.current=a.action??(dx||dz?walk:rest);
  group.children[2].visible=pose.current.state==='DRINK';
  const ring=group.children[1];
  ring.visible=pose.current.state==='SWIM';ring.scale.setScalar(.7+.65*(t*4%1));
 });
 return <group ref={ref} name={'tour/'+v.id}>
  <group scale={.84}><Chibi role="guest" styleId={1+Number(v.id.split('-').at(-1))%40} outfit={wet?'swimwear':v.outfit} animation={()=>pose.current}/></group>
  <mesh visible={false} position={[0,-poolDepth.floating,-.44]} rotation={[-Math.PI/2,0,0]}>
   <ringGeometry args={[.43,.47,24]}/><meshBasicMaterial transparent opacity={.8} depthWrite={false} color="#edffff"/>
  </mesh>
  <mesh visible={false} position={[.24,.86,.29]}><cylinderGeometry args={[.078,.057,.16,12]}/><meshStandardMaterial color="#f8d79b"/></mesh>
 </group>
}
