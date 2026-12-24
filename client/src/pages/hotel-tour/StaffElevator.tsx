import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { executiveFloor, level, physicalFloor } from './building';
import { staffDestinations, crewTrip, liftCrewSize, staffLift as lift } from './executiveLayout';
import { Label } from './BuildingInterior';
import { Chibi, SoftBox as Box } from './Shapes';
import type { Journey, Snapshot } from './journey';
import { guestScale } from './animation';
import { ExecutiveLaptop } from './management/ExecutiveLaptop';
import { agent } from './management/simulation/registry';

const navy='#0F172A', gold='#B8860B', brass='#c5a778';
function BoardingCrew({index,world}:{index:number;world:Journey}) {
  const npc=useRef<Group>(null);
  const [mounted,setMounted]=useState(false);
  const id=world.get().executiveRoster?.[index];
  useFrame(()=>{
    const actor=npc.current;
    if(!actor) return;
    const clock=crewTrip(index,world.executiveCrewClock);
    const position=index%liftCrewSize;
    const start=1.42+position*.22;
    actor.visible=clock>=start && clock<3.17 && world.get().staffPhase==='IDLE' &&
      (!id||!world.get().executiveNoShows?.includes(id));
    // Avoid sampling every skeleton on the ground floor after its lift has departed.
    if(actor.visible!==mounted)setMounted(actor.visible);
    if(!actor.visible)return;
    const progress=Math.max(0,Math.min(1,(clock-start)/.96));
    const row=position<2?-.31:.31;
    actor.position.set(lift.x+(position%2?.31:-.31),0,lift.hall[1]+.56+row+(lift.cabin[1]-lift.hall[1]-.56)*progress);
  });
  return <>
    <group ref={npc} visible={false} rotation={[0,Math.PI,0]} scale={guestScale}>
      {mounted&&<Chibi grip="laptop" role={agent(id??'')?.npcLook??(index%2?'manager':'desk')} shadow={false} animation={()=>({state:'WALK'})}/>}
    </group>
    {mounted&&<ExecutiveLaptop actor={npc}/>}
  </>;
}
export default function StaffElevator({world,state}:{world:Journey;state:Snapshot}) {
  const cab=useRef<Group>(null), panels=useRef<Group>(null), landingDoor=useRef<Group>(null), frame=level(state.floor).elevation;
  const inside=state.stage==='cabin' && state.staffPhase!=='IDLE';
  const granted=state.staffPhase!=='IDLE';
  useFrame(() => {
    const {y,open}=world.staffCabin;
    if(cab.current) cab.current.position.y=y;
    if(landingDoor.current) landingDoor.current.visible=Math.abs(y-frame)>.065 || open<.08;
    if(panels.current) panels.current.children.forEach((panel,i)=>{panel.position.x=(i?1:-1)*(.44+open*.94);});
  });
  return <>
    {!inside && <group position={[lift.x,frame,lift.doorZ+.02]}>
      <Box at={[0,2.58,.03]} size={[2.64,.51,.25]} color={navy}/>
      <Label text="STAFF ONLY · THANG MÁY NỘI BỘ" at={[0,2.61,.174]} width={2.48} height={.22}/>
      <Box at={[0,2.23,.04]} size={[2.21,.20,.19]} color={navy}/>
      <Label text={physicalFloor[state.staffFloor]} at={[0,2.23,.15]} width={.31} height={.16}/>
      {[-1.025,1.025].map(x=><group key={x}>
        <Box at={[x,1.16,0]} size={[.22,2.31,.23]} color={navy}/>
        <Box at={[x,1.16,.135]} size={[.033,2.23,.036]} color={gold}/>
      </group>)}
      <group ref={landingDoor}><Box at={[0,1.08,-.06]} size={[1.80,2.14,.09]} color={brass}/></group>
      <Box at={[-1.19,1.32,.12]} size={[.36,.56,.14]} color={navy}/>
      <Box at={[-1.19,1.43,.203]} size={[.12,.066,.024]} color={granted?'#83c6a2':state.staffDenied?'#ef8b77':'#d6b167'} glow={.51}/>
      <Label text="▰" at={[-1.19,1.27,.206]} width={.14} height={.16}/>
      {state.floor===executiveFloor && <Label text="EXECUTIVE ELEVATOR LOBBY" at={[-2.65,2.86,.25]} width={2.6} height={.19}/>}
    </group>}
    <group ref={cab} position={[lift.x,world.staffCabin.y,lift.z]}>
      <Box at={[0,-.033,0]} size={[lift.w,.081,lift.d]} color="#9d8068"/>
      <Box at={[0,2.26,0]} size={[lift.w,.14,lift.d]} color={navy}/>
      <Box at={[0,2.16,0]} size={[1.10,.04,.31]} color="#f7d9a0" glow={.75}/>
      <Box at={[0,1.11,-.97]} size={[lift.w,2.24,.09]} color="#878c91"/>
      {[-1.015,1.015].map(x=><group key={x}>
        <Box at={[x,1.12,0]} size={[.11,2.24,1.94]} color="#949da2"/>
        <Box at={[x*.95,.93,0]} size={[.09,.06,1.7]} color={gold}/>
      </group>)}
      <group ref={panels} position={[0,0,.92]}>{[-1,1].map(side=><group key={side}>
        <Box at={[0,1.10,0]} size={[.9,2.20,.08]} color={brass}/>
        <Box at={[side*.35,1.10,.047]} size={[.055,2.13,.03]} color={gold}/>
      </group>)}</group>
      <Box at={[.941,1.45,.15]} size={[.065,.9,.65]} color={navy}/>
      <Label text={physicalFloor[state.staffTarget??state.staffFloor]+' · STAFF'} at={[.902,1.76,.15]} width={.5} height={.14} rotation={[0,-Math.PI/2,0]}/>
      {staffDestinations.map((floor,i)=><group key={floor} position={[.89,1.14+.205*Math.floor(i/2),.26-.22*(i%2)]}
        onClick={event=>{if(state.stage==='cabin'&&['OPEN','CLOSING','MOVING'].includes(state.staffPhase)&&event.delta<7){event.stopPropagation();world.chooseStaffFloor(i+1);}}}>
        <Box at={[0,0,0]} size={[.04,.177,.178]} color={floor===world.selectedStop?'#ffe3a7':gold}/>
        <Label text={physicalFloor[floor]} at={[-.026,0,0]} width={.15} height={.14} rotation={[0,-Math.PI/2,0]}/>
      </group>)}
    </group>
    {state.floor===1 && state.management && state.meetingActivity==='prepare' && <group position={[0,frame,0]}>
      {Array.from({length:state.executiveRoster?.length ?? 12},(_,index)=><BoardingCrew key={index} {...{index,world}}/>)}
    </group>}
  </>;
}
