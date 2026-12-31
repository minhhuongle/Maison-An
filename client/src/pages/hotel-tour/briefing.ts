import type {AgentId} from './management/simulation/scenarios';
import {boardroom,gmSeat,seats} from './executiveLayout';
import {guestScale} from './animation';
import {staff} from './staffGait';
import type {XY} from './building';

// Same invitation order as the director's instant briefing, alternating sides.
export const departmentHeads:AgentId[]=['A31','A37','A43','A61','A64','A16','A19'];
export const briefingSeats=[gmSeat,...departmentHeads.map((_,i)=>seats[1+Math.floor(i/2)+(i%2)*6])];
export const cushionTop=.434+.115/2;
export const seatedY=cushionTop-(staff.hip+.014-.22*.75)*guestScale;
export function morningBriefing(minute:number){
  const m=((minute%1440)+1440)%1440;
  return m>=540&&m<630;
}

// Counter, north service aisle, double doors, then the gap between N4 and N5.
const gap=(seats[4].anchor[0]+seats[5].anchor[0])/2;
export const teaStop:XY=[gap,boardroom.table[1]-boardroom.table[3]/2-.47];
export const teaRoute:XY[]=[[5.03,-6.19],[5.03,-8.84],[boardroom.doorHall[0],-8.84],
  boardroom.doorInside,[gap,boardroom.doorInside[1]],teaStop];
const lengths=teaRoute.slice(1).map(([x,z],i)=>Math.hypot(x-teaRoute[i][0],z-teaRoute[i][1]));
const speed=1.56, distance=lengths.reduce((a,b)=>a+b,0);
export const arrival=distance/speed;
export const placed=arrival+1.2;
export const returned=arrival*2+2.4;
export function teaPose(t:number){
  const back=t>arrival+2.4;
  let d=Math.min(distance,Math.max(0,back?returned-t:t)*speed);
  let i=0;
  while(i<lengths.length-1&&d>lengths[i])d-=lengths[i++];
  const [x,z]=teaRoute[i],dx=teaRoute[i+1][0]-x,dz=teaRoute[i+1][1]-z;
  const phase=t>=returned?'station':back?'return':t>=arrival?'serve':'outbound';
  return {phase,x:x+dx*d/lengths[i],z:z+dz*d/lengths[i],
    yaw:phase==='station'?0:Math.atan2(dx,dz)+(back?Math.PI:0),delivered:t>=placed};
}
