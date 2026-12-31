import {useHotelShift} from '../HotelSchedule';
import {briefingSeats,departmentHeads,seatedY} from '../briefing';
import {DirectorShift} from './DirectorShift';
import {FinishPlane} from '../Finishes';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ExecutiveLaptop, LaptopFinish, type LaptopTracker } from './ExecutiveLaptop';
import { deskDepth } from './laptopMotion';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { CanvasTexture, MathUtils, Object3D, Shape, SRGBColorSpace, type Group, type InstancedMesh, type MeshBasicMaterial } from 'three';
import { Label } from '../BuildingInterior';
import { HingedLeaf } from '../HingedLeaf';
import { boardLeaves, officeDoors } from '../doors';
import { Chibi, Orb, SoftBox as Box, Tube } from '../Shapes';
import { guestScale, type Motion } from '../animation';
import { seatingRoute, walkAttendee } from './boardroomWalk';
import {storyBuilding,type XYZ} from '../building';
import { boardroom, boardroomWalls, officePartitions, executiveRooms, deskItems, seats, type Seat } from '../executiveLayout';
import { assignedExecutive, distance, type Journey, type Snapshot } from '../journey';
import { agents } from './agents';
import { agent as simulationAgent } from './simulation/registry';
import { pick, type Lang } from './language';
import type { Slide } from './presentation';

const cream='#FAF6F0', navy='#0F172A', gold='#B8860B', brass='#c7a16c', wood='#5a3628', leather='#384c4b';
const [bx,bz,bw,bd]=boardroom.bounds;
const [tx,tz,tw,td]=boardroom.table;
function tableOutline() {
  const outline=new Shape(), radius=td/2, straight=tw/2-radius;
  outline.moveTo(-straight,-radius);
  outline.lineTo(straight,-radius);
  outline.absarc(straight,0,radius,-Math.PI/2,Math.PI/2,false);
  outline.lineTo(-straight,radius);
  outline.absarc(-straight,0,radius,Math.PI/2,Math.PI*1.5,false);
  outline.closePath();
  return outline;
}
const tableShape=tableOutline();
const tabletop={depth:.10, bevelEnabled:true, bevelSize:.026, bevelThickness:.015, bevelSegments:2, curveSegments:14};

function Palm({at}:{at:XYZ}) {
  return <group position={at}>
    <Tube at={[0,.24,0]} size={[.42,.48,.42]} color={navy}/>
    <Tube at={[0,.73,0]} size={[.063,.99,.063]} color={wood}/>
    {Array.from({length:7},(_,i)=><group key={i} rotation={[0,i*Math.PI*2/7,0]}>
      <Orb at={[.21,1.30,0]} size={[.60,.095,.21]} rotation={[0,0,-.31]} color={i%2?'#4e7458':'#2f634a'}/>
    </group>)}
  </group>;
}

type Furnishing={at:XYZ;size:XYZ;color:string;pitch?:number};
const chairParts:Furnishing[]=[
  {at:[0,.197,.29],size:[.47,.038,.126],color:brass},
  {at:[0,.195,.15],size:[.048,.048,.31],color:gold},
  {at:[0,.434,0],size:[.56,.115,.59],color:leather},
  {at:[0,.756,-.242],size:[.55,.58,.115],color:leather},
  {at:[0,.924,-.304],size:[.40,.038,.022],color:brass},
  {at:[0,.245,0],size:[.10,.36,.10],color:gold},
  {at:[0,.075,0],size:[.44,.036,.078],color:gold},
  {at:[0,.075,0],size:[.078,.036,.44],color:gold},
];
const deskParts:Furnishing[]=[
  {at:[.25,.022,-.017],size:[.143,.035,.205],color:'#dfcba1'},
  {at:[.343,.035,-.018],size:[.019,.019,.147],color:gold},
  {at:[-.27,.053,.036],size:[.077,.104,.077],color:'#9eb1a9'},
  {at:[0,.047,-.14],size:[.38,.072,.069],color:wood},
];
type PlacedPart=Furnishing & {yaw:number};
function placeFurniture(item:Seat,parts:Furnishing[],desk=false):PlacedPart[] {
  const [x,,z]=item.anchor, yaw=item.yaw, sin=Math.sin(yaw), cos=Math.cos(yaw);
  return parts.map(part=>{
    const [dx,y,dz]=part.at;
    return {...part, at:[x+dx*cos+dz*sin,y+(desk ? .86 : 0),z+dz*cos-dx*sin+(desk ? cos*deskDepth(item) : 0)],yaw};
  });
}
const batches=new Map<string,PlacedPart[]>();
for(const item of seats) {
  const parts=[...placeFurniture(item,chairParts),...(item.agent?placeFurniture(item,deskParts,true):[])];
  for(const part of parts) {
    const batch=batches.get(part.color);
    if(batch) batch.push(part);
    else batches.set(part.color,[part]);
  }
}
function FurnitureBatch({color,parts}:{color:string;parts:PlacedPart[]}) {
  const mesh=useRef<InstancedMesh>(null);
  useLayoutEffect(()=>{
    const target=mesh.current;
    if(!target) return;
    const object=new Object3D();
    parts.forEach((part,index)=>{
      object.position.set(...part.at);object.scale.set(...part.size);object.rotation.set(part.pitch??0,part.yaw,0,'YXZ');
      object.updateMatrix();target.setMatrixAt(index,object.matrix);
    });
    target.instanceMatrix.needsUpdate=true;target.computeBoundingSphere();
  },[parts]);
  return <instancedMesh ref={mesh} args={[undefined,undefined,parts.length]}>
    <boxGeometry/><meshStandardMaterial color={color} roughness={.79}/>
  </instancedMesh>;
}

function DeskName({item,lang}:{item:Seat;lang:Lang}) {
  const agent=agents.find(candidate=>candidate.id===item.agent);
  const profile=item.agent&&simulationAgent(item.agent);
  const title=profile ? pick(lang,profile.name) : agent ? pick(lang,agent.department) : '';
  const z=item.anchor[2]+Math.cos(item.yaw)*deskDepth(item);
  return <group position={[item.anchor[0],.86,z]} rotation={[0,item.yaw,0]}>
    {title && <Label text={item.agent+' · '+title} at={[0,.055,-.177]} rotation={[0,Math.PI,0]} width={.36} height={.052}/>}
  </group>;
}

function fillScreen(context:CanvasRenderingContext2D,slide:Slide|undefined) {
  const {width,height}=context.canvas;
  context.fillStyle=navy; context.fillRect(0,0,width,height);
  context.strokeStyle='#bf9750'; context.lineWidth=3; context.strokeRect(29,29,width-58,height-58);
  context.fillStyle='#e7bc75'; context.font='600 27px Georgia';
  context.fillText('AURELIA GRAND SAIGON   /   EXECUTIVE BOARDROOM',54,83);
  context.fillStyle=cream; context.font='600 64px Georgia';
  context.fillText(slide?.title ?? 'Aurelia Grand Saigon',54,171,width-102);
  context.font='600 45px system-ui'; context.fillStyle='#edc991';
  context.fillText(slide?.value ?? 'Executive briefing',54,243,width-102);
  if(slide) {
    const max=Math.max(1,...slide.rows.map(row=>row.value));
    const step=slide.rows.length>5?40:48;
    context.font='21px system-ui';
    slide.rows.forEach((row,i)=>{
      const y=299+i*step;
      context.fillStyle=cream; context.fillText(row.label,55,y+20,235);
      context.fillStyle='#304658'; context.fillRect(309,y+3,520,19);
      context.fillStyle=brass; context.fillRect(309,y+3,Math.max(0,row.value/max)*520,19);
      context.fillStyle=cream; context.fillText(new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(row.value),855,y+20,99);
    });
  }
  context.font='20px system-ui'; context.fillStyle='#e5d4b6';
  context.fillText([slide?.period,slide?.unit,slide?.presenter].filter(Boolean).join('   ·   '),54,height-87,width-102);
  context.fillText(slide?.source ?? 'Aurelia Grand Saigon',54,height-54,width-102);
}

function Led({slide,laptop=false}:{slide?:Slide;laptop?:boolean}) {
  const material=useRef<MeshBasicMaterial>(null);
  useEffect(()=>{
    const target=material.current;
    if(!target) return;
    const canvas=document.createElement('canvas'); canvas.width=1024; canvas.height=664;
    const context=canvas.getContext('2d');
    if(!context) return;
    fillScreen(context,slide);
    const texture=new CanvasTexture(canvas); texture.colorSpace=SRGBColorSpace;
    target.map=texture; target.needsUpdate=true;
    return ()=>{ target.map=null; texture.dispose(); };
  },[slide]);
  if(laptop)return <ExecutiveLaptop seat={seats[0]}><meshBasicMaterial ref={material} toneMapped={false}/></ExecutiveLaptop>;
  const [w,h]=boardroom.screenSize;
  return <group position={boardroom.screen} rotation={[0,Math.PI/2,0]}>
    <Box at={[0,0,0]} size={[w+.13,h+.12,.12]} color={brass}/>
    <Box at={[0,0,.066]} size={[w+.036,h+.03,.021]} color={navy}/>
    <mesh position={[0,0,.081]}><planeGeometry args={[w,h]}/><meshBasicMaterial ref={material} toneMapped={false}/></mesh>
  </group>;
}

function BoardroomDoor({world,stateLabel,briefing}:{world:Journey;stateLabel:string;briefing:boolean}) {
  return <>
    {boardLeaves.map((leaf,i)=><HingedLeaf key={i} world={world} door={world.meetingDoor} heldOpen={briefing} leaf={leaf} id="mg-entry" height={2.36}>
      <Box at={[leaf.width/2,1.17,0]} size={[leaf.width,2.36,.068]} color="#a7c9bf" opacity={.35}/>
      <Box at={[leaf.width-.025,1.2,0]} size={[.04,2.40,.079]} color={brass}/>
      <Box at={[leaf.width-.13,1.20,0]} size={[.045,.42,.155]} color={gold}/>
    </HingedLeaf>)}
    {officeDoors.map(({leaf,id})=><HingedLeaf key={id} world={world} door={world.officeDoors.get(id)!} leaf={leaf} id={id} height={2.1}>
      <Box at={[leaf.width/2,1.06,0]} size={[leaf.width,2.09,.07]} color={wood}/>
      <Box at={[leaf.width/2,1.48,0]} size={[leaf.width-.17,.93,.08]} color="#556965"/>
      <Box at={[leaf.width-.15,1,0]} size={[.16,.054,.15]} color={brass}/>
    </HingedLeaf>)}
    <group rotation={[0,Math.PI/2,0]} position={[boardroom.door[0],0,boardroom.door[2]]}>
    <Box at={[0,2.42,0]} size={[.15,.12,2.06]} color={gold}/>
    <Label text="PHÒNG HỌP ĐIỀU HÀNH" at={[.117,2.79,0]} width={2.63} height={.21} rotation={[0,Math.PI/2,0]}/>
    <Label text="EXECUTIVE BOARDROOM · TẦNG 2" at={[.116,2.56,0]} width={2.63} height={.145} rotation={[0,Math.PI/2,0]}/>
    <Label text={stateLabel} at={[.12,1.55,-1.04]} width={.71} height={.17} rotation={[0,Math.PI/2,0]}/>
    </group>
  </>;
}

function Attendee({world,item,index,tracker}:{world:Journey;item:Seat;index:number;low:boolean;tracker:LaptopTracker}) {
  const [mounted,setMounted]=useState(false);
  const walk=useRef({distance:-1,speaking:0});
  const placement=useRef(0);
  const bubble=useRef<HTMLSpanElement>(null);
  useEffect(()=>()=>{world.executiveWalkers.delete(item.agent!);},[world,item.agent]);
  const group=useRef<Group>(null), motion=useRef<Motion>({state:'IDLE'});
  const route=useMemo(()=>seatingRoute(item),[item]);
  const length=useMemo(()=>route.slice(1).reduce((sum,b,i)=>sum+distance(route[i],b),0),[route]);
  useFrame((_,dt)=>{
    const actor=group.current;
    if(!actor||world.paused)return;
    const progress=walk.current, state=world.get();
    if(bubble.current){
      const speech=world.speechBubble;
      const visible=actor.visible&&state.boardroomInside&&world.executiveReady.has(item.agent!)&&speech?.id===item.agent;
      bubble.current.hidden=!visible;
      bubble.current.style.display=visible?'block':'none';
      if(visible&&speech){
        const line=speech.text.length>142?speech.text.slice(0,139)+'…':speech.text;
        if(bubble.current.textContent!==line)bubble.current.textContent=line;
      }
    }
    const result=walkAttendee(world,item,index,progress,route,length,dt);
    actor.visible=!!result||world.executiveWalkers.has(item.agent!);
    if(actor.visible!==mounted)setMounted(actor.visible);
    if(!result){motion.current={state:'IDLE'};return;}
    const {sample,traveled,elapsed,invited,departing}=result;
    const speaking=state.managementSpeaker===item.agent&&traveled>=length+1.8&&invited;
    const [x,,z]=item.anchor;
    const chairEntry=placement.current=MathUtils.smoothstep(traveled,length,length+1.8);
    progress.speaking=MathUtils.clamp(progress.speaking+Math.min(dt,.12)*(speaking?2:-2),0,1);
    const sit=chairEntry*(1-progress.speaking);
    const isSeated=sit>=1;
    if(isSeated && invited && item.agent) world.markExecutiveSeated(item.agent);
    const aroundChair=MathUtils.smoothstep(sit,0,.32)*(1-MathUtils.smoothstep(sit,.74,1));
    actor.userData.meetingRole=isSeated?item.agent:undefined;
    actor.position.set(sample.done?MathUtils.lerp(sample.x,x,sit)+.61*aroundChair:sample.x,
      sample.done?sit*seatedY:0,
      sample.done?MathUtils.lerp(sample.z,z,sit):sample.z);
    const speaker=state.managementSpeaker&&seats.find(seat=>seat.agent&&assignedExecutive(state,seat.agent)===state.managementSpeaker);
    const face=sample.done? (speaker && !speaking ?
      item.yaw+MathUtils.clamp(MathUtils.euclideanModulo(Math.atan2(speaker.anchor[0]-x,speaker.anchor[2]-z)-item.yaw+Math.PI,Math.PI*2)-Math.PI,-.44,.44)
      : item.yaw):
      sample.yaw+(departing?Math.PI:0);
    const turn=Math.atan2(Math.sin(face-actor.rotation.y),Math.cos(face-actor.rotation.y));
    actor.rotation.y+=turn*Math.min(1,dt*8);
    motion.current=sample.done?speaking&&sit===0?{state:'PRESENT_REPORT',progress:(elapsed*.55)%1}:isSeated?{state:'SITTING',seat:'desk'}:
      {state:departing||speaking?'STAND_UP':'SIT_DOWN',progress:departing||speaking?1-sit:sit,seat:'desk'}:{state:'WALK'};
  });
  const roles=['desk','house','bartender','attendant','desk','manager','security','manager'] as const;
  const role=simulationAgent(item.agent!)?.npcLook??roles[index%roles.length];
  return <>
    <group name={'delegate/'+item.agent} ref={group} visible={false} scale={guestScale}>
      {mounted&&world.get().managementSpeaker===item.agent&&<Html center position={[0,2.16,0]} pointerEvents="none" zIndexRange={[28,17]}><span className="ma-talk" ref={bubble}/></Html>}
      {mounted&&(<Chibi grip="laptop" role={role} idleSeed={index+1} playbackRate={()=>world.paused?0:world.visitRate} shadow={false} animation={()=>motion.current}/>)}</group>
    {mounted&&<ExecutiveLaptop actor={group} placement={placement} seat={item} tracker={tracker}/>}
  </>;
}

function SignedPacket({world}:{world:Journey}) {
  const paper=useRef<Group>(null);
  useFrame(()=>{
    if(!paper.current) return;
    const delivered=world.get().meetingActivity==='depart';
    const time=world.seconds-world.executiveMotionAt;
    const fraction=delivered?MathUtils.smoothstep(time,0,1.8):1;
    paper.current.position.set(MathUtils.lerp(-.47,deskItems['mg-document'][0],fraction),
      deskItems['mg-document'][1]+Math.sin(Math.PI*fraction)*.21,
      MathUtils.lerp(-1.53,deskItems['mg-document'][2],fraction));
    paper.current.rotation.y=MathUtils.lerp(-.32,0,fraction);
  });
  return <group ref={paper} position={deskItems['mg-document']}>
    <Box at={[0,0,0]} size={[.31,.030,.28]} color="#e2ccb0"/>
    <Box at={[0,.019,-.051]} size={[.20,.008,.026]} color={gold}/>
    {[-.015,.02,.047].map(z=><Box key={z} at={[0,.019,z]} size={[.197,.006,.009]} color="#736354"/>)}
  </group>;
}

export default function ExecutiveFloor({world,state,lang,low}:{world:Journey;state:Snapshot;lang:Lang;low:boolean}) {
  const {briefing,experience}=useHotelShift();
  const tracker=useRef<LaptopTracker>(new Map()).current;
  useFrame(({gl})=>{
    const data=gl.domElement.dataset;
    const clock=String(Math.floor(world.executiveCrewClock)),count=String(world.executiveReady.size);
    if(data.executiveClock!==clock)data.executiveClock=clock;
    if(data.executiveAttendees!==count)data.executiveAttendees=count;
    let carried=0,docked=0;
    for(const phase of tracker.values()){
      if(phase==='carried')carried++;
      if(phase==='desk')docked++;
    }
    if(data.executiveLaptopCount!==String(tracker.size)||data.executiveCarriedLaptops!==String(carried)||data.executiveDeskLaptops!==String(docked)){
      data.executiveLaptopCount=String(tracker.size);data.executiveCarriedLaptops=String(carried);
      data.executiveDeskLaptops=String(docked);data.executiveLaptopTransfers=String(tracker.size-docked-carried);
      data.executiveLaptopIds=[...tracker.keys()].join(',');
    }
  });
  const slide=world.executiveBoard;
  const active=state.meetingActivity==='prepare';
  const doorStatus=briefing?'IN PROGRESS':state.managementSpeaker?'DO NOT DISTURB':state.executiveMeetingOpen?'IN PROGRESS':active?'MEETING SCHEDULED':'AVAILABLE';
  return <group name="aurelia-executive-floor">
    <FinishPlane area={[bx,bz,bw,bd]} y={.005} kind="wool" cuts={[[storyBuilding.lift.x,storyBuilding.lift.z,2.02,2.04]]} across/>
    {officePartitions.map(({id,rect:[x,z,w,d]})=><Box key={id} at={[x,1.41,z]} size={[w,2.82,d]} color="#c9bba6"/>)}
    {executiveRooms.map(room=><group key={room.id}>
      <Label text={room.vi+'  ·  '+room.en} at={[room.open[0],2.35,room.open[1]+.1]} rotation={[0,0,0]} width={2.4} height={.26}/>

    </group>)}
    {boardroomWalls.map(({id,rect:[x,z,w,d]})=>{
      if(state.observation&&id.endsWith('-south'))return null;
      if(id==='glass-north') return <group key={id}>
        <Box at={[x,.30,z]} size={[w,.51,.15]} color={wood}/>
        <Box at={[x,3.93,z]} size={[w,.86,.15]} color={wood}/>
        <Box at={[x,2.06,z]} size={[w,3.09,.045]} color="#abd5d0" opacity={.12}/>
        {boardroom.windowCenters.map(center=><group key={center}>
          <Box at={[center-1.18,2.06,z]} size={[.104,3.14,.15]} color={brass}/>
          <Box at={[center,3.53,z+.10]} size={[2.35,.085,.17]} color={gold}/>
          <Box at={[center-(state.managementCurtain?0:1.01),2.03,z+.13]}
            size={[state.managementCurtain?2.37:.27,3.07,.10]} color="#c6a987"/>
        </group>)}
      </group>;
      if(id==='wood-west') return <group key={id}>
        <Box at={[x,2.25,z]} size={[w,4.50,d]} color={wood}/>
        {[-5.74,-5.20,-.53,.04,.59].map(panel=><Box key={panel} at={[x+.077,2.23,panel]} size={[.06,3.21,.16]} color={brass}/>)}
      </group>;
      return <group key={id}>
        <Box at={[x,1.54,z]} size={[w,2.96,d]} color="#b9d1c9" opacity={.24}/>
        <Box at={[x,3.72,z]} size={[w,1.56,d]} color={wood}/>
        <Box at={[x,.23,z]} size={[w,.38,d+.035]} color={wood}/>
        <Box at={[x,2.99,z]} size={[w,.065,d+.04]} color={gold}/>
      </group>;
    })}
    <group visible={!state.observation}>
    <Box at={[bx,4.48,bz]} size={[bw,.08,bd]} color="#e9dbbf"/>
    <Box at={[bx,4.32,bz]} size={[bw-.82,.12,bd-.81]} color={wood}/>
    <Box at={[bx,4.246,bz]} size={[bw-.97,.055,bd-.94]} color="#f2c98b" glow={.43}/>
    <Box at={[bx,4.21,bz]} size={[bw-1.19,.085,bd-1.19]} color="#c8b89c"/>
    {boardroom.pendants.map(x=><group key={x} position={[x,0,tz]}>
      <Tube at={[0,3.94,0]} size={[.05,.46,.05]} color={gold}/>
      <Tube at={[0,3.72,0]} size={[1.48,.06,1.48]} color={brass}/>
      <Tube at={[0,3.67,0]} size={[1.29,.052,1.29]} color="#ffe3aa" glow={.62}/>
    </group>)}
    </group>
    {!low && <pointLight position={[-4.4,3.8,-2.8]} intensity={22} color="#ffd398" distance={12}/>}
    <BoardroomDoor world={world} stateLabel={doorStatus} briefing={briefing}/>
    <Label text="AURELIA GRAND SAIGON" at={[-10.36,4.03,-2.85]} width={4.19} height={.31} rotation={[0,Math.PI/2,0]}/>
    <Tube at={[-10.32,3.34,.89]} size={[.53,.059,.53]} color={gold} rotation={[0,0,Math.PI/2]}/>
    <Box at={[-10.27,3.38,.89]} size={[.023,.16,.025]} color={navy}/>
    {boardroom.planters.map(at=><Palm key={at[0]} at={at}/>)}
    {[-6.30,.20].map(z=><group key={z} position={[-10.29,2.51,z]} rotation={[0,Math.PI/2,0]}>
      <Box at={[0,0,0]} size={[1.29,1.54,.11]} color={brass}/>
      <Box at={[0,0,.068]} size={[1.15,1.39,.05]} color="#304c44"/>
      <Orb at={[.29,.39,.105]} size={[.29,.29,.014]} color="#e5b56d"/>
      {[-.3,.0,.27].map((x,i)=><Box key={x} at={[x,-.09+i*.085,.104]} size={[.48,.028,.016]} color="#d1b373" rotation={[0,0,.44-i*.17]}/>)}
      {[-.25,.02,.27].map((x,i)=><Box key={x} at={[x,-.38+i*.062,.109]} size={[.43,.029,.018]} color="#9bb79c" rotation={[0,0,.25]}/>)}
    </group>)}
    <Led slide={slide}/>
    <mesh position={[tx,.739,tz]} rotation={[-Math.PI/2,0,0]}>
      <extrudeGeometry args={[tableShape,tabletop]}/><meshStandardMaterial color={wood} roughness={.51}/>
    </mesh>
    <mesh position={[tx,.749,tz]} rotation={[-Math.PI/2,0,0]} scale={[1.006,1.011,.26]}>
      <extrudeGeometry args={[tableShape,tabletop]}/><meshStandardMaterial color={brass} metalness={.5} roughness={.42}/>
    </mesh>
    <mesh position={[tx,.851,tz]} rotation={[-Math.PI/2,0,0]} scale={[.87,.53,.04]}>
      <extrudeGeometry args={[tableShape,tabletop]}/><meshStandardMaterial color="#42332f" roughness={.84}/>
    </mesh>
    {[-2.02,2.02].map(delta=><Box key={delta} at={[tx+delta,.413,tz]} size={[.56,.73,td*.42]} color={wood}/>)}
    {[...batches].map(([color,parts])=><FurnitureBatch key={color} {...{color,parts}}/>)}
    <LaptopFinish>
    {briefing&&briefingSeats.map((item,i)=>{
      const id=i===0?'A02':departmentHeads[i-1];
      const [x,,z]=item.anchor;
      return <group key={id} name={'briefing/'+id} position={[x,seatedY,z]} rotation={[0,item.yaw,0]}
        scale={guestScale} userData={{aureliaStaff:true,staffId:id,role:id,anchorId:'boardroom/'+item.id,
          shiftId:'office-09-18',seated:true,meetingRole:id,ambient:'meeting'}}>
        <Chibi role={simulationAgent(id)?.npcLook??'manager'} idleSeed={i+4}
          playbackRate={()=>world.paused?0:world.visitRate} shadow={false} animation={()=>({state:'SITTING',seat:'desk'})}/>
      </group>;
    })}
    {!experience&&seats.map((item,i)=>{
      const id=item.agent&&assignedExecutive(state,item.agent);
      if(!id)return null;
      const assignment={...item,agent:id};
      return <group key={item.id+'-'+id}>
        <DeskName item={assignment} lang={lang}/><Attendee item={assignment} {...{world,index:state.executiveRoster?.indexOf(id)??i-1,low,tracker}}/>
      </group>;
    })}
    <Led slide={slide} laptop/>
    </LaptopFinish>
    <Box at={deskItems['mg-tablet']} size={[.26,.032,.24]} color={state.meetingActivity==='depart'?'#518378':'#263b51'}/>
    <SignedPacket world={world}/>
    <DirectorShift world={world}/>
    <Box at={[.24,.89,-2.23]} size={[.024,.025,.19]} color={gold}/>
    <Box at={deskItems['mg-phone']} size={[.12,.027,.20]} color={navy}/>
    <Box at={deskItems['mg-remote']} size={[.067,.032,.175]} color={brass}/>
    <Tube at={deskItems['mg-mic']} size={[.047,.31,.047]} color={navy} rotation={[0,0,.20]}/>
    <Tube at={[.14,.91,-3.54]} size={[.137,.12,.137]} color={cream}/>
    <Box at={[5.79,state.observation?.27:2.08,-4.3]} size={[4.07,state.observation?.54:4.15,.13]} color={wood}/>
    <Box visible={!state.observation} at={[7.2,2.08,1.91]} size={[6.85,4.15,.13]} color={cream}/>
    <Box visible={!state.observation} at={[7.18,4.19,-1.2]} size={[6.92,.12,6.47]} color={cream}/>
    <Box at={[7.18,.058,-1.2]} size={[6.92,.017,6.47]} color="#d7b999"/>
    <Box at={[6.85,.072,.66]} size={[6.10,.012,1.58]} color="#243942"/>
    {[-.71,.71].map(side=><Box key={side} at={[6.85,.081,.66+side]} size={[6.1,.008,.018]} color={brass}/>)}
    {[4.62,5.92,7.22,8.52,9.82].map(x=><group key={x}>
      <Box at={[x,2.1,1.83]} size={[.058,4.03,.065]} color={wood}/>
      <Box at={[x,3.41,1.73]} size={[.13,.36,.17]} glow={.62} color="#ffe5a4"/>
      <Box at={[x,2.1,-4.21]} size={[.045,3.93,.04]} color={brass}/>
    </group>)}
    <group visible={!state.observation}>
    <Box at={[7.16,1.72,1.76]} size={[5.64,.53,.06]} color={navy}/>
    <Label text="PHÒNG HỌP ĐIỀU HÀNH   ·   EXECUTIVE BOARDROOM   →" at={[7.16,1.72,1.719]} width={5.54} height={.32} rotation={[0,Math.PI,0]}/>
    </group>
    {state.observation&&[5.32,8.45].map(x=><group key={x} position={[x,.07,-1.6]}>
      <Box at={[0,.77,0]} size={[2.36,.09,.89]} color={wood}/>
      {[-1,1].map(k=><Box key={k} at={[k,.38,0]} size={[.09,.76,.72]} color={brass}/>)}
      <Box at={[0,1.13,.16]} size={[.78,.47,.07]} color={navy}/>
      <Box at={[0,.88,.16]} size={[.13,.19,.06]} color={brass}/>
      <Box at={[0,.84,-.24]} size={[.62,.04,.19]} color={cream}/>
      <Box at={[0,.26,-.99]} size={[.61,.52,.56]} color={navy}/>
      <Box at={[0,.8,-1.24]} size={[.61,.58,.08]} color={navy}/>
    </group>)}
    <Box at={[10.56,2.08,-.92]} size={[.13,4.15,13.1]} color="#ac8e73"/>
    <Label text="02  /  EXECUTIVE FLOOR" at={[8.34,2.54,-3.42]} width={2.20} height={.21}/>
  </group>;
}
