import type {Journey} from './journey';
import {staff} from './staffGait';
import {person} from './management/simulation/staffDirectory';
import {employee} from './management/simulation/officeWork';
import type {AgentId} from './management/simulation/scenarios';
import {Chibi,type StaffLook} from './Shapes';
import type {Floor} from './building';
import {paRooms} from './pa01';
import {useHotelShift} from './HotelSchedule';
import type {Visit} from './commerce/arrivals';

import {backDepth,pelvisHeight,headDistance,hairDepth,guestScale} from './animation';
import {occupiedRooms} from './stayAllocation';
import type {Night} from './roomLedger';

export function StayRoster({floor,live,night}:{floor:Floor;live:Visit[];night?:Night}){
  const assigned=new Set(live.flatMap(v=>v.phase==='stay'&&v.room?[v.room]:[]));
  const occupied=occupiedRooms(assigned,night);
  return <>{paRooms.filter(r=>r.floor===floor&&occupied.has(r.roomId)).map(r=>{
    // Guests on an excursion keep their room. Party/Excursion owns their
    // single moving avatar, including the lift ride between floors.
    if(assigned.has(r.roomId))return <group key={r.roomId} name={'occupied/'+r.roomId}
      position={[r.x,.81,r.rect[1]]} userData={{resident:true}}>
      <pointLight color="#ffbe73" distance={4.6} intensity={2.8} decay={1.5}/>
    </group>;
    const i=paRooms.indexOf(r);
    if(i%2===0)return <group key={r.roomId} name={'occupied/'+r.roomId}
      position={[r.x+(r.bed==='Twin'?-.614:r.lounge?-.35:0),.58+(backDepth-pelvisHeight)*.84,r.door[1]+r.side*(r.rect[3]-1.53+.75-headDistance*guestScale)]}
      scale={.84} rotation={[0,r.side===1?Math.PI:0,0]} userData={{resident:true,ambient:'bed'}}>
      <Chibi role="guest" idleSeed={i+1} styleId={i%8} shadow={false} animation={()=>({state:'LYING',progress:1,pillowLift:.145/guestScale+hairDepth-backDepth+.035})}/>
    </group>;
    const z=r.door[1]+r.side*(r.rect[3]-3.56);
    return <group key={r.roomId} name={'occupied/'+r.roomId} position={[r.x-.22,.035,z]}
      scale={.84} rotation={[0,(i%3-1)*.54,0]} userData={{resident:true,ambient:'bed'}}>
      <Chibi role="guest" idleSeed={i+1} styleId={i%8} shadow={false} animation={()=>({state:i%3?'IDLE':'TALK'})}/>
    </group>;
  })}</>;
}

const guestLevels:Floor[]=[2,3,8,4];
function Post({world,id,role,x,z,seated=false,service=false}:{
  world:Journey;id:AgentId|`house-${number}`;role:StaffLook;x:number;z:number;seated?:boolean;service?:boolean
}){
  const worker=employee(id);
  const code=worker?.role??id as AgentId;
  const member=worker??person(code);
  if(!member||world.get().executiveRoster?.includes(code)||world.work?.absent.includes(id))return null;
  // ExecutiveFloor desktop seats and Shapes.Chibi staff capsule (height 1.5).
  const seatTop=.07+.26+.52/2;
  const seatedBase=seatTop-(staff.hip+.014-.22*.75)*guestScale;
  return <group name={'duty/'+id} userData={{aureliaStaff:true,staffId:id,role:code,staffName:member.name,
    shiftId:service?'service':'office-09-18',anchorId:'post/'+(worker?guestLevels[worker.slot]:role)+'/'+x+'/'+z,seated,ambient:'desk'}} scale={guestScale}
    position={[x,seated?seatedBase:.03,z]} rotation={[0,seated?0:.56,0]}>
    <Chibi role={role} idleSeed={x+z} playbackRate={()=>world.paused?0:world.visitRate} shadow={false}
      animation={()=>seated?{state:'USE_COMPUTER',seat:'upright'}:{state:role==='attendant'?'SERVE_GUEST':'TAKE_NOTES'}}/>
  </group>;
}

export function DutyRoster({floor,world}:{floor:Floor;world:Journey}){
  const {office}=useHotelShift();
  if(floor===7)return <>
    <Post world={world} id="A36" role="attendant" x={-5.6} z={-9} service/>
    {office&&<Post world={world} id="A56" role="attendant" x={4.3} z={-9}/>}
  </>;
  if(!office)return null;
  if(floor===6)return <>
    <Post world={world} id="A12" role="manager" x={5.32} z={-2.59} seated/>
    <Post world={world} id="A13" role="desk" x={8.45} z={-2.59} seated/>
  </>;
  if(floor===1)return <Post world={world} id="A32" role="desk" x={1.14} z={-3.52}/>;
  const slot=guestLevels.indexOf(floor);
  if(slot<0||!world.projectingOffices)return null;
  return <Post world={world} id={`house-${slot}`} role="house" x={-4.3} z={-9}/>;
}
