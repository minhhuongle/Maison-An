import {staff} from '../staffGait';
import { MathUtils } from 'three';
import type { XY } from '../building';
import { boardroom, crewTrip, executiveWalkable, executiveWaypoints, staffLift, type Seat } from '../executiveLayout';
import { distance, routeBetween, type Journey } from '../journey';
export const responseDelay=(index:number)=>[1.5,3.5,2,3.25,1.75,3.75,4][index]??2.5;
const routes=new Map<string,XY[]>();
export function seatingRoute(item:Seat) {
  const cached=routes.get(item.id);
  if(cached) return cached;
  const free=([x,z]:XY)=>executiveWalkable(x,z,true);
  const entry=executiveWaypoints[5];
  const arrive=routeBetween(staffLift.hall,entry,free),approach=routeBetween(entry,item.approach,free);
  if(!arrive.length||!approach.length||distance(arrive.at(-1)!,entry)>.01||distance(approach.at(-1)!,item.approach)>.01)return [];
  const route=[staffLift.hall,...arrive,...approach];
  routes.set(item.id,route);
  return route;
}
function locationAlong(route:XY[],meters:number) {
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],length=distance(a,b);
    if(meters<length-.00001) return {x:MathUtils.lerp(a[0],b[0],meters/length),z:MathUtils.lerp(a[1],b[1],meters/length),
      yaw:Math.atan2(b[0]-a[0],b[1]-a[1]),done:false};
    meters-=length;
  }
  const [x,z]=route.at(-1)!;
  return {x,z,yaw:0,done:true};
}

export function walkAttendee(world:Journey,item:Seat,index:number,progress:{distance:number},
  route:XY[],length:number,dt:number) {
  const state=world.get(), elapsed=world.seconds-world.executiveMotionAt;
  // Stagger by remaining distance, so both aisles join the single doorway in order.
  const leaveAfter=Math.max(0,(30-length)/staff.speed)+index*(1.38/staff.speed);
  const arrival=crewTrip(index,world.executiveCrewClock)-5.78-index%4*.48;
  const pending=world.seconds-world.executiveSeatingAt-responseDelay(index);
  const invited=state.meetingActivity==='prepare' && !state.executiveNoShows?.includes(item.agent!);
  const departing=state.meetingActivity==='depart';

  if(!route.length)return;
  if(!invited&&!departing)progress.distance=-1;
  if(invited&&arrival>=0&&pending>=0&&progress.distance<0&&(state.managementDoor||state.boardroomVisited)){
    progress.distance=world.executiveReady.has(item.agent!)?length+1.8:0;
  }

  if(progress.distance<0) {world.executiveWalkers.delete(item.agent!);return;}
  const step=Math.min(dt,.12)*(departing?-staff.speed:staff.speed);
  const traveled=departing&&elapsed<leaveAfter?progress.distance:Math.min(length+1.8,progress.distance+step);
  if(traveled<0){
    progress.distance=-1;world.executiveWalkers.delete(item.agent!);return;
  }
  const sample=locationAlong(route,Math.max(0,traveled));
  if(!sample.done){
    const next:XY=[sample.x,sample.z];
    if(!state.managementDoor&&Math.abs(sample.x-boardroom.door[0])<.5&&Math.abs(sample.z-boardroom.door[2])<1)return;
    for(const [id,other] of world.executiveWalkers){
      if(id===item.agent||distance(next,other)>=.64)continue;
      // Only yield to someone in front along the direction of motion.
      const dx=other[0]-sample.x,dz=other[1]-sample.z;
      if((dx*Math.sin(sample.yaw)+dz*Math.cos(sample.yaw))*(departing?-1:1)>0)return;
    }
    world.executiveWalkers.set(item.agent!,next);
  }else world.executiveWalkers.delete(item.agent!);
  progress.distance=traveled;
  return {sample,traveled,elapsed,invited,departing};
}
