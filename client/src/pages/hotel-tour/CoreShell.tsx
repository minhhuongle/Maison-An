import {SITE_SCALE} from './building';
import {landingWall} from './wetPlan';
import {place} from './management/simulation/officeWork';
import {useMemo,useRef} from 'react';
import {useFrame,type ThreeEvent} from '@react-three/fiber';
import type {Group} from 'three';
import {PLAN_BOUNDS as B,level,type Floor} from './building';
import {highLane,lip,lowLane,stair,stairDoor,stairIndex,stairStops,turn} from './coreLayout';
import {SetPieces,type Pieces} from './SetPieces';
import {Label} from './BuildingInterior';
import type {Journey} from './journey';

const brass='#c29652',walnut='#593326',cream='#e9d9bc',navy='#214047';
function Flight({index,world}:{index:number;world:Journey}){
 const h=stairStops[index].height/2,run=lip-turn,slope=Math.atan2(h,run),len=Math.hypot(h,run);
 const build=useMemo(()=>(p:Pieces)=>{
   const n=Math.ceil(h/.172),rise=h/n,tread=run/n;
   for(const side of [-1,1]){
    const z=side>0?lowLane:highLane;
    for(let i=0;i<n;i++){
      const x=lip-(i+.5)*tread,y=side>0?(i+1)*rise:2*h-i*rise;
      p.add('box',[x,y-rise*.5-.035,z],[tread+.002,rise+.07,2.13],i%2?'#eee5d7':'#dfd7c9');
      p.add('box',[x+side*(tread/2-.02),y+.006,z],[.035,.014,2.12],brass);
      if(i%2===0)p.add('light',[x,y+.13,z+side*1.05],[.135,.07,.045],'#ffe6a1');
    }
    for(const k of [-1,1]){
      const row=z+k*1.024;
      for(const [offset,size,color] of [[.99,.063,walnut],[.91,.038,brass],[.18,.05,brass]] as const)
        p.add('box',[(lip+turn)/2,h-side*h/2+offset,row],[len,size,.069],color,[0,0,-side*slope]);
      for(let j=0;j<=4;j++)p.add('box',[lip-run*j/4,h*(side>0?j/4:2-j/4)+.49,row],[.045,.98,.045],brass);
    }
   }
   p.add('box',[turn-1.67/2,h-.09,stair.z],[1.67,.18,stair.d],cream);
   p.add('box',[5.4,h+.94,stair.z],[.07,.09,4.5],walnut);
 },[run,h,slope,len]);
 function hit(e:ThreeEvent<MouseEvent>){
  if(world.flight!==undefined&&world.flight!==index)return;
  e.stopPropagation();if(e.delta>6)return;
  (e.nativeEvent.target as HTMLCanvasElement).focus({preventScroll:true});
  world.walkStairs(index,[(e.point.x/SITE_SCALE),(e.point.z/SITE_SCALE)]);
 }
 return <group name={'flight/'+index}>
   <SetPieces name="marble-treads" build={build}/>
   <mesh position={[turn-.835,h+.014,stair.z]} onClick={hit}>
    <boxGeometry args={[1.67,.025,4.6]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/>
   </mesh>
   {[-1,1].map(side=><group key={side} position={[(lip+turn)/2,h-side*h/2+.07,side>0?lowLane:highLane]} rotation={[0,0,-side*slope]}>
     <mesh onClick={hit}><boxGeometry args={[len,.14,2.14]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh>
     {[-1,1].map(k=><mesh key={k} position={[0,.42,k*1.02]}><boxGeometry args={[len,.64,.022]}/><meshStandardMaterial color="#98c7d3" transparent opacity={.28} depthWrite={false}/></mesh>)}
   </group>)}
 </group>
}
function wallPlan(floor:Floor,p:Pieces){
 const h=level(floor).height;
 const box=(x:number,z:number,w:number,d:number,c=cream,height:number=h)=>p.add('box',[x,height/2,z],[w,height,d],c);
 if(floor!==5){
 box(0,B.back+.08,B.width,.16);
 box(B.west+.08,B.centerZ,.16,B.depth);
 if(floor===1||floor===7){
   box(B.east-.08,(B.back-20.4)/2,.16,-20.4-B.back);
   if(floor===1){
     // The service entrance shares the east façade. Leave the full width
     // of the lift lobby clear for pedestrians walking to the stairs.
     box(13.12,-15.19,.16,10.42);
     box(13.12,-3.46,.16,8.92);
   }else box(13.12,-9.7,.16,21.4);
   box(13.12,4.5,.16,3);
 }else box(B.east-.08,B.centerZ,.16,B.depth);
 if(floor===1)for(const k of [-1,1])box(k*7.32,5.85,11.72,.15);else box(0,5.86,B.width,.14);
 for(let i=0;i<12;i++){
  const x=B.west+1.1+i*2.2;
  p.add('box',[x,h*.53,B.back+.13],[1.86,h*.67,.06],navy);
  p.add('box',[x,h*.53,B.back+.18],[.043,h*.67,.05],brass);
 }
 }
 for(const [x,z,w,d] of [[5.23,-16.55,.12,5.56],...(floor===5?[]:[landingWall(floor)]),[8.1,-13.91,5.85,.15]])
   box(x,z,w,d);
 for(const k of [-1,1])box(11.82+k*.98,-13.91,.1,.24,brass,2.38);
 p.add('box',[11.82,2.47,-13.91],[2.04,.36,.17],navy);

}
export function CoreShell({world,floor,cut}:{world:Journey;floor:Floor;cut:boolean}){
 const i=stairIndex(floor),door=useRef<Group>(null);
 const build=useMemo(()=>(p:Pieces)=>wallPlan(floor,p),[floor]);
 useFrame((_,dt)=>{
   const [x,z]=world.actor.at;
   const close=(a:number,b:number)=>Math.hypot(a-stairDoor[0],b-stairDoor[1])<2.15;
   const open=world.get().floor===floor&&close(x,z)||world.cat.floor===floor&&close(world.cat.x,world.cat.z)||
     world.stairTraffic.has(floor)||world.work?.trips.some(trip=>{
       if(!trip.stairs||trip.finished)return false;
       const p=place(trip);
       return p.floor===floor&&close(p.x,p.z);
     });
   const width=open?.035:1;
   if(door.current)door.current.scale.x+=(width-door.current.scale.x)*Math.min(dt*11,1);
 });
 if(i<0)return null;
 return <>
  <SetPieces name="square-shell" build={build}/>
  <Label at={[11.82,2.46,-13.8]} width={1.88} height={.29} text="CẦU THANG BỘ"/>
  <group ref={door} position={[10.87,1.16,-13.9]}>
   <mesh position={[.95,0,0]} onClick={e=>{e.stopPropagation();world.walk([11.76,-15.9]);}}>
    <boxGeometry args={[1.88,2.28,.08]}/><meshStandardMaterial color="#8ba7a2" transparent opacity={.36} depthWrite={false}/></mesh>
  </group>
  {i<stairStops.length-1&&<Flight index={i} world={world}/>}
  {i>0&&(!cut||i===stairStops.length-1)&&<group position={[0,-stairStops[i-1].height,0]}><Flight index={i-1} world={world}/></group>}
  {!cut&&floor!==5&&<group position={[0,level(floor).height-.13,0]}>
   {[[0,-22.4,26.4,4.4],[0,-2.1,26.4,16.2],[-4.1,-15.3,18.2,10.2],[11.95,-15.3,2.5,10.2],[7.85,-13.95,5.7,1.38]].map(([x,z,w,d],n)=><mesh key={n} position={[x,0,z]}><boxGeometry args={[w,.2,d]}/><meshStandardMaterial color="#ebddc1"/></mesh>)}
  </group>}
 </>
}
