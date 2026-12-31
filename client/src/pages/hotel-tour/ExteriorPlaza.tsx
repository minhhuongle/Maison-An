import {useMemo,useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,InstancedMesh,Object3D} from 'three';
import {Label} from './BuildingInterior';
import {GrandCourt} from './GrandCourt';
import {bayXs} from './hospitalityRoutes';
import {SetPieces,type Pieces} from './SetPieces';
import {gardenPool} from './estate';
import type {Journey} from './journey';

const gold='#d7a353',ink='#192d39';
export const bays=bayXs;
function garden(p:Pieces){
 const [x,z]=gardenPool;
 for(const [w,h,y,c] of [[2.82,.28,.18,'#c7ab83'],[2.63,.06,.345,'#46a5b9'],[.46,.59,.57,gold],[.87,.095,.91,'#92dcdb']] as const)
  p.add('drum',[x,y,z],[w,h,w*.55],c);
 for(let i=0;i<20;i++)p.ball(x+1.18*Math.sin(i*.314),.4,z+.62*Math.cos(i*.314),.085,'#ffd685',true);
 for(const k of [-1,1]){
  p.add('drum',[13.62,.4,2+k*1.74],[.76,.72,.76],ink);
  p.ball(13.62,.98,2+k*1.74,.9,'#336b45');
  for(let i=0;i<9;i++)p.ball(13.62+.31*Math.sin(i*2.4),1.21,2+k*1.74+.31*Math.cos(i*2.4),.14,i%2?'#ffdbab':'#e17e87');
  p.add('drum',[13.46,1.42,2+k*1.18],[.23,2.84,.23],gold);
  for(let j=0;j<14;j++)p.ball(13.46, .2+j*.18,2+k*1.18,.35,j%2?'#e67e95':'#fff2de');
 }
 for(let j=0;j<=20;j++)p.ball(13.46,2.65+Math.sin(j*.157)*.85,2+1.18*Math.cos(j*.157),.36,j%2?'#fff6ea':'#c85b78');

}
function vehicle(i:number,p:Pieces){
 const c=['#fffdf9','#c13236','#222939'][i];
 p.add('box',[0,.44,0],[i===2?2.4:2.04,.52,1.08],c);
 p.add('box',[0,.88,0],[1.41,.44,.97],ink);
 p.add('box',[0,1.13,0],[1.49,.085,1.02],c);
 for(const k of [-1,1]){
  p.add('box',[0,.86,k*.49],[.08,.47,.034],c);
  for(const t of [-1,1])p.add('drum',[k*.65,.29,t*.51],[.43,.17,.43],'#142131',[Math.PI/2,0,0]);
  p.ball(1.04,.56,k*.36,.15,'#fff7be',true);
 }
}
const cars=bays.map((_,i)=>(p:Pieces)=>vehicle(i,p));
export function ExteriorPlaza({world,vehicles}:{world:Journey;vehicles:boolean}){
 const [slip,issue]=useState('');
 const last=useRef('');
 const drops=useRef<InstancedMesh>(null),ring=useRef<Group>(null),park=useRef<Group>(null);
 const o=useMemo(()=>new Object3D(),[]);
 useFrame(({clock})=>{
  const time=clock.elapsedTime;
  if(drops.current)for(let i=0;i<96;i++){
   const a=Math.floor(i/12)*Math.PI/4,k=(time*.94+i/12)%1;
   o.position.set(1.1*k*Math.cos(a),.93+2.8*k*(1-k)-.54*k,.59*k*Math.sin(a));
   o.scale.set(.044,.095,.044);o.updateMatrix();drops.current.setMatrixAt(i,o.matrix);
  }
  if(drops.current)drops.current.instanceMatrix.needsUpdate=true;
  if(ring.current)ring.current.scale.setScalar(.25+.91*(time%1));
  const e=world.estate;
  if(!park.current)return;

  let label='';
  park.current.children.forEach((g,i)=>{
   const ticket=e?.cars.find(c=>c.slot===i);
   g.visible=!e||!!ticket;
   const distance=ticket?Math.min(ticket.leave-e!.minute,e!.minute-ticket.enter):6;
   g.position.z=12.43+Math.max(0,2-distance)*1.1;
   if(ticket&&distance<=4){

    const time=String(Math.floor(ticket.enter/60)).padStart(2,'0')+':'+String(ticket.enter%60).padStart(2,'0');
    label=ticket.model+' '+ticket.paint+' · '+time+' · '+(i?'100k/h':'VIP');
   }
  });
  if(world.valet){
    const ticket=world.valet,slot=ticket.model==='VF 3'?0:2;
    const car=park.current.children[slot];
    if(car){car.visible=true;car.position.z=12.43;}

    const min=ticket.at%1440;
    label=ticket.model+' · '+String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0')+' · '+(slot?'100k/h':'Miễn phí');
  }
  if(last.current!==label){last.current=label;issue(label)}
 });
 return <group name="exterior-plaza">
  <GrandCourt world={world} vehicles={vehicles}/>
  <SetPieces name="garden-fountain" build={garden}/>
  <group position={[gardenPool[0],0,gardenPool[1]]}>
   <instancedMesh ref={drops} args={[undefined,undefined,96]} frustumCulled={false}><sphereGeometry args={[.5,5,4]}/><meshBasicMaterial color="#b6efff"/></instancedMesh>
   <group ref={ring} position={[0,.398,0]}><mesh rotation={[Math.PI/2,0,0]} scale={[1,.55,1]}><torusGeometry args={[1,.018,4,32]}/><meshBasicMaterial color="#d1fcff"/></mesh></group>
  </group>
  <group ref={park} visible={vehicles}>{cars.map((build,i)=><group key={i} position={[bays[i],.07,12.43]} rotation={[0,Math.PI/2,0]}><SetPieces name={'car/'+i} build={build}/></group>)}</group>
  {slip&&<Label text={slip} at={[10.3,1.9,10.48]} width={3.5} height={.37}/>}
  {bays.map((x,i)=><Label key={x} text={'VIP · 0'+(i+1)} at={[x,.13,14.49]} rotation={[-Math.PI/2,0,0]} width={1.86} height={.45}/>)}
 </group>
}
