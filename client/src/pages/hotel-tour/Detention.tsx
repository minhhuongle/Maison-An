import {useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group,Object3D} from 'three';
import {Chibi,SoftBox} from './Shapes';
import {Label} from './BuildingInterior';
import {cells,daysLeft,type Custody} from './custody';
import type {Journey} from './journey';
import {incidentAt} from './civicPlan';
const clip=(u:number)=>Math.min(1,Math.max(0,u));

// The central passage stays unoccupied. Move through it before turning
// down the space BETWEEN the two rows of berths. Reverse for release.
function escort(actor:Object3D,u:number,slot:number){
  const [x,z]=cells[slot];
  const forward=clip(u/.63),side=clip((u-.63)/.22),row=clip((u-.85)/.15);
  actor.position.set(x*side,.14,7.17-10.03*forward+(z+2.86)*row);
  actor.rotation.y=u>=1?0:u<.63?Math.PI:u<.85?Math.sign(x)*Math.PI/2:z<-2.86?Math.PI:0;
}
function roster(custody:Custody,minute:number){
  let fight=0,trade=0;
  let origin='';
  for(const c of custody.cases.values()){
    if(!c.admitted)continue;
    if(c.reason==='fight')fight=Math.max(fight,daysLeft(c,minute)??0);
    else if((daysLeft(c,minute)??0)>=trade){
      trade=daysLeft(c,minute)??0;
      const m=c.incidentMinute%1440;
      origin='Cổng Nam · '+Math.floor(m/60)+':'+String(m%60).padStart(2,'0')+' · Khách #'+c.guestId;
    }
  }
  return [fight?'Xô xát · '+fight+' ngày':'',trade?'Mua bán “đào” trái phép · '+origin+' · '+trade+' ngày':'',
    custody.waiting.length?'Chờ nhận · '+custody.waiting.length:''].filter(Boolean).join('   |   ')||'KHU TẠM GIỮ';
}

export function Detention({world}:{world:Journey}){
  const bars=useRef<Group>(null),inside=useRef<Group>(null),guards=useRef<Group>(null);
  const moving=useRef(-1),previous=useRef(-1);
  const [present,setPresent]=useState(0);
  const [board,label]=useState('KHU TẠM GIỮ');
  useFrame(({gl})=>{
    const {custody,minute}=world.city;
    if(!inside.current||!bars.current||!guards.current)return;
    const phase=incidentAt('police',minute,world.estate?.conflict).phase;
    if(gl.domElement.dataset.police!==phase)gl.domElement.dataset.police=phase;
    if(previous.current!==Math.floor(minute)){
      previous.current=Math.floor(minute);label(roster(custody,minute));
    }
    moving.current=-1;
    guards.current.visible=false;
    bars.current.position.x=0;
    for(const child of inside.current.children)child.visible=false;
    // Reuse each visitor's rig through reception, the cell and release.
    // Empty slots need no skeleton or animation subscription.
    let mask=0;
    const find=(id:number)=>{
      mask|=1<<id;
      return inside.current!.children.find(a=>a.name==='detainee/'+id);
    };
    const move=(id:number,u:number,slot:number,leaving=false)=>{
      const actor=find(id);
      if(!actor)return;
      actor.visible=true;actor.userData.ambient=u>=1?'detention':undefined;escort(actor,u,slot);
      if(u>=1)return;
      moving.current=id;
      if(leaving)actor.rotation.y+=Math.PI;
      const guard=guards.current!;
      guard.visible=true;guard.position.set(0,.14,Math.max(.07,actor.position.z+.39));
      guard.rotation.y=leaving?0:Math.PI;
      if(u>.35&&u<.76)bars.current!.position.x=2.14;
    };
    for(const c of custody.cases.values()){
      if(c.cellIndex!==undefined)move(c.id,1,c.cellIndex);
    }
    const slot=custody.occupied.indexOf(undefined);
    custody.waiting.forEach((c,i)=>{
      if(c.at+11>minute)return;
      if(i===0&&slot!==-1&&minute>=custody.availableFrom-8){
        const u=clip((minute-Math.max(c.at+11,custody.availableFrom-8))/8);
        move(c.id,Math.min(.999,u),slot);
      }else{
        const queued=find(c.id);
        if(queued){
          queued.visible=true;
          queued.position.set(i%2?1.56:-1.56,.14,4.15+Math.floor(i/2)*.92);
          queued.rotation.y=Math.PI;
        }
      }
    });
    for(let i=custody.log.length-1;i>=0;i--){
      const e=custody.log[i];
      if(minute-e.at>=8)break;
      if(e.action==='Mãn hạn')move(e.id,1-(minute-e.at)/8,e.cellIndex!,true);
    }
    if(mask!==present)setPresent(mask);
  });
  return <group name="police/custody">
    <group ref={bars} position={[0,1.55,-.72]}>
      {[-3,-2,-1,0,1,2,3].map(i=><SoftBox key={i} at={[i*.29,0,0]} size={[.073,2.91,.084]} color="#17263f"/>)}
      <SoftBox at={[.78,0,.08]} size={[.29,.34,.19]} color="#FACC15"/>
    </group>
    <Label text={board} at={[0,4.09,3.91]} width={11.65} height={.69}/>
    <group ref={inside}>
      {Array.from({length:12},(_,id)=>(present&(1<<id))!==0&&<group key={id} visible={false} name={'detainee/'+id}>
        <Chibi role="guest" idleSeed={id+3} playbackRate={()=>world.paused?0:world.visitRate} styleId={id+1} motion={()=>moving.current===id}/>
      </group>)}
    </group>
    <group ref={guards}>{[-.78,.78].map(k=><group key={k} position-x={k}>
      <Chibi role="security" motion={()=>true} gesture={()=> 'carry'}/>
    </group>)}</group>
  </group>;
}
