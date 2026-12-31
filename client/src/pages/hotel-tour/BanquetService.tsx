import {useHotelShift} from './HotelSchedule';
import {arrival,placed,teaPose,teaStop} from './briefing';
import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {level} from './building';
import {bridalCare} from './hospitalityRoutes';
import type {Journey} from './journey';
import {SetPieces,type Pieces} from './SetPieces';
import {Label} from './BuildingInterior';
import {Chibi} from './Shapes';

const steel='#bdccd2',navy='#193342',gold='#c8a053';
function prep(p:Pieces){
 p.add('box',[6.28,.52,-5.06],[3.46,1.03,1.04],navy);
 p.add('box',[6.28,1.071,-5.06],[3.61,.088,1.16],steel);
 for(let j=0;j<3;j++){
  const x=5.06+j*1.22;
  p.add('box',[x,1.14,-5.1],[.92,.066,.55],'#c8a079');
  for(let i=0;i<5;i++)p.ball(x-.32+i*.16,1.23,-5.1,.145,['#b43529','#78b24a','#ffbc46'][j]);
  p.add('box',[x,.6,-5.59],[.93,.71,.03],steel);
  p.add('box',[x,.84,-5.62],[.42,.054,.06],gold);
 }
}
function cart(p:Pieces){
 for(const y of [.22,.87])p.add('box',[0,y,0],[.85,.058,.61],steel);
 for(const i of [-1,1])for(const k of [-1,1]){
  p.add('box',[i*.39,.54,k*.27],[.047,.83,.047],steel);
  p.ball(i*.39,.13,.27*k,.19,navy);
 }
}
function meal(p:Pieces){
 p.add('drum',[0,0,0],[.6,.036,.58],steel);
 for(let j=0;j<6;j++)p.ball(.15*Math.cos(j),.08,.15*Math.sin(j),.145,j%2?'#df9132':'#599850');
 p.ball(0,.1,0,.23,'#a23129');
}
function Vanity({world}:{world:Journey}){
 const group=useRef<Group>(null);
 useFrame(()=>{
  const g=group.current!,minute=world.venueMinute;
  const party=bridalCare(world.estate,minute);
  g.visible=!!party;
  if(!party)return;
  g.children.forEach((duo,i)=>{
   const brush=duo.children[2];
   brush.position.y=1.55+.07*Math.sin(minute*6+i);
   brush.rotation.z=.24*Math.sin(minute*4+i);
  });
 });
 return <group ref={group} name="bridal-care">
  {(['bride','groom'] as const).map((role,i)=>{
   const k=i?1:-1;
   return <group key={role} position={[k*1.5,0,-17.64]}>
    <group position={[0,.177,0]} rotation={[0,Math.PI,0]} scale={.8}><Chibi role="guest" ceremony={role} styleId={i?6:1} animation={()=>({state:'SITTING',seat:'upright',progress:1})}/></group>
    <group position={[-k*.79,.06,-.16]} rotation={[0,k*1.66,0]} scale={.82}>
     <Chibi role="attendant" animation={()=>({state:'SERVE_GUEST'})}/>
     <Label text={i?'Chỉnh trang':'Trang điểm'} at={[0,2.25,0]} width={1.59} height={.32}/>
    </group>
    <group position={[-k*.37,1.54,-.22]}>
     <mesh position={[0,-.15,0]} rotation={[0,0,-k*.51]}><cylinderGeometry args={[.028,.031,.34,7]}/><meshStandardMaterial color={gold}/></mesh>
     <mesh position={[k*.095,.01,0]}><sphereGeometry args={[.072,10,6]}/><meshStandardMaterial color={i?'#cb845b':'#b76b79'}/></mesh>
    </group>
   </group>
  })}
 </group>;
}
function teaSet(p:Pieces){
 p.add('box',[0,0,0],[.64,.044,.40],gold);
 p.add('box',[0,.025,0],[.59,.012,.35],navy);
 p.add('drum',[-.16,.113,0],[.18,.16,.18],'#fffcf1');
 p.add('drum',[-.16,.2,0],[.14,.024,.14],gold);
 p.ball(-.16,.23,0,.048,gold);
 for(const k of [-1,1]){
  p.add('drum',[.005,.079,k*.09],[.093,.094,.093],'#fff5dc');
  p.add('drum',[.005,.128,k*.09],[.074,.009,.074],'#995320');
  p.add('drum',[.174,.056,k*.08],[.16,.028,.156],'#fffefd');
  p.ball(.174,.107,k*.08,.102,k===1?'#ce8440':'#f1c57e');
 }
}

// One courier and one tray in T2 coordinates. React owns this whole lifecycle.
function PastryStation({world}:{world:Journey}){
 const {office,briefing}=useHotelShift();
 const state=world.get();
 const manual=!!state.management&&state.meetingActivity==='prepare';
 const working=office||manual;
 const chef=useRef<Group>(null),tray=useRef<Group>(null),elapsed=useRef(0);
 const rate=()=>world.paused?0:world.visitRate;
 const walking=()=>chef.current?.userData.phase==='outbound'||chef.current?.userData.phase==='return';
 useFrame((_,dt)=>{
  const c=chef.current!,dish=tray.current!;
  // Wait for the last representative to clear the manual meeting's entrance.
  const ready=manual&&world.get().executiveSeated&&world.executiveReady.size>0&&
    world.executiveReady.size>=(world.get().executiveRoster?.length??0);
  if(!briefing&&!manual)elapsed.current=0;
  else if(briefing||ready||elapsed.current>0)elapsed.current+=Math.min(dt,.2)*rate();
  const t=elapsed.current,pose=teaPose(t);
  const phase=t>0?pose.phase:'station';
  c.position.set(pose.x,.058,pose.z);c.rotation.y=t?pose.yaw:0;
  Object.assign(c.userData,{phase,delivered:pose.delivered,serving:phase==='serve'&&pose.delivered,
    ambient:briefing||manual?'meeting':'chef',meetingRole:'chef',elapsed:t});
  dish.visible=t>0;
  const p=Math.min(1,Math.max(0,(t-arrival)/(placed-arrival)));
  const blend=p*p*(3-2*p);
  dish.position.set((pose.x+.43*Math.sin(pose.yaw))*(1-blend)+teaStop[0]*blend,
    1.04-.159*blend,(pose.z+.43*Math.cos(pose.yaw))*(1-blend)+(teaStop[1]+1.14)*blend);
  dish.rotation.y=pose.delivered?0:pose.yaw;
  dish.userData.placed=pose.delivered;
 });
 return <group name="pastry-shift" visible={working}>
   <group name="pastry-server" ref={chef} scale={.86}
     userData={{aureliaStaff:true,staffId:'banquet-prep/5.03',anchorId:'kitchen/5.03',role:'chef',shiftId:manual?'meeting':'office-09-18'}}>
    <Chibi role="chef" idleSeed={13} playbackRate={rate} motion={walking}
      gesture={()=>chef.current?.userData.phase==='station'?'mix':chef.current?.userData.delivered?undefined:'carry'}
      animation={()=>({state:walking()?'WALK':'SERVE_GUEST',speed:walking()?1.56:0})}/>
   </group>
   <group name="pastry-counter" position={[6.23,.058,-6.19]} scale={.86}
     userData={{aureliaStaff:true,staffId:'banquet-prep/6.23',anchorId:'kitchen/6.23',role:'chef',ambient:'chef',shiftId:manual?'meeting':'office-09-18'}}>
    <Chibi role="chef" idleSeed={17} playbackRate={rate} gesture={()=>'mix'} animation={()=>({state:'SERVE_GUEST'})}/>
   </group>
   <group ref={tray} name="briefing-tray" visible={false}><SetPieces name="tea-service" build={teaSet}/></group>
 </group>;
}

export function BanquetService({floor,world}:{floor:6|7;world:Journey}){
 const courier=useRef<Group>(null),dish=useRef<Group>(null),plate=useRef<Group>(null);
 useFrame(()=>{
  const run=world.serviceRun,g=courier.current!;
  g.visible=!!run&&(floor===7)===(run.lift>=.5);
  if(plate.current){
   plate.current.visible=!!run?.delivered;
   if(run)plate.current.position.set(run.table[0],.86,run.table[1]+.33);
  }
  if(!run||!g.visible)return;
  g.position.set(run.x,level(6).elevation-level(floor).elevation+.06+run.lift*(level(7).elevation-level(6).elevation),run.z);
  g.rotation.y=run.t<5?0:run.yaw;
  dish.current!.visible=run.loaded;
 });
 return <>
  {floor===6?<group name="banquet-prep">
   <SetPieces name="preparation" build={prep}/>
   <Label text="BẾP TIỆC" at={[6.28,.76,-4.51]} width={1.98} height={.35}/>
   <PastryStation world={world}/>
  </group>:<>
   <Vanity world={world}/>
   <group ref={plate}><SetPieces name="served-plate" build={meal}/></group>
  </>}
  <group ref={courier} visible={false} name="banquet-courier">
    <group scale={.83}><Chibi role="chef" grip="cart" animation={()=>({state:world.serviceRun?.walking?'PUSH_CART':'SERVE_GUEST',speed:1})}/></group>
    <group position={[0,0,.53]}>
      <SetPieces name="service-cart" build={cart}/>
      <group ref={dish} position={[0,.94,0]}><SetPieces name="tray" build={meal}/></group>
    </group>
  </group>
 </>;
}
