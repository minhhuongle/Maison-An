import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import type {Journey} from '../journey';
import {guestScale,type Motion} from '../animation';
import {Chibi,SoftBox as Box} from '../Shapes';
import {Label} from '../BuildingInterior';
import {gmSeat,seats} from '../executiveLayout';
import {useHotelShift} from '../HotelSchedule';
import {directorPose} from './directorPose';

// The autonomous manager never writes to the player's route, pose or camera.
export function DirectorShift({world}:{world:Journey}){
 const {experience}=useHotelShift();
 const group=useRef<Group>(null),people=useRef<Group>(null),folder=useRef<Group>(null);
 const motion=useRef<Motion>({state:'IDLE'});
 useFrame((_,dt)=>{
  const t=world.venueMinute,s=world.get(),actor=group.current!;
  const pos=directorPose(t);
  const busy=!!s.meetingActivity||s.executiveSeatId===gmSeat.id;
  actor.visible=!experience&&!!world.estate&&!busy&&!(s.floor===6&&Math.hypot(world.actor.at[0]-pos.x,world.actor.at[1]-pos.z)<.59);
  people.current!.visible=actor.visible&&pos.meeting;
  folder.current!.visible=t>=1005&&world.expansion.current.reports.length>0;
  actor.position.set(pos.x,pos.walking?0:.48-.623*guestScale,pos.z);
  actor.rotation.y=pos.angle;
  motion.current=pos.walking?{state:'WALK'}:{state:'SITTING',seat:'desk'};
  if(!actor.visible)return;
  for(const [door,z] of [[world.meetingDoor,-7.39],[world.officeDoors.get('mg-office-admin')!,-10.56]] as const){
   if(pos.walking&&Math.abs(pos.z-z)<1.85)door.request(true);
   if(s.floor!==6)door.update(Math.min(.18,dt),[[pos.x,pos.z]]);
  }
 });
 return <group name="director-shift">
  <Box at={[1,.77,-14.75]} size={[1.37,.1,.66]} color="#694735"/>
  <Box at={[1,.39,-14.68]} size={[1.19,.73,.36]} color="#22374a"/>
  <Box at={[1,.48,-15.42]} size={[.56,.11,.52]} color="#22554a"/>
  <Box at={[1,.47,-15.69]} size={[.57,.9,.1]} color="#22554a"/>
  <Label text="GIÁM ĐỐC" at={[1,.59,-14.47]} width={.98} height={.21}/>
  <Box at={[1,.99,-14.65]} size={[.57,.36,.06]} color="#172639"/>
  <Box at={[1,.99,-14.69]} size={[.52,.32,.02]} color="#78c7cb"/>
  <group ref={folder} name="investment-report"><Box at={[1.47,.84,-14.8]} size={[.31,.04,.41]} color="#e6b448"/></group>
  <group ref={group} scale={guestScale} name="director-agent"><Chibi role="manager" animation={()=>motion.current}/></group>
  <group ref={people}>
   {[3,5,9,11].map((i,k)=>{
    const seat=seats[i],[x,y,z]=seat.anchor;
    return <group key={i} position={[x,y-.623*guestScale,z]} rotation={[0,seat.yaw,0]} scale={guestScale}>
     <Chibi role={(['house','security','desk','attendant'] as const)[k]} animation={()=>({state:'SITTING',seat:'desk'})}/>
    </group>;
   })}
  </group>
 </group>;
}
