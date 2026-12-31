import {adminOffice} from '../pa01';
import {boardroom,gmSeat} from '../executiveLayout';
import type {XY} from '../building';

const route:XY[]=[[1,-15.42],[.1,-15.42],adminOffice.door,[.1,-9],[1.13,-9],
 boardroom.doorHall,boardroom.doorInside,[1.13,-5.6],[2.24,-5.6],gmSeat.approach,[gmSeat.anchor[0],gmSeat.anchor[2]]];
export function directorPose(t:number){
 const meeting=t>=540&&t<630;
 const travel=t>=535&&t<540||t>=630&&t<635;
 if(!travel){
  const [x,z]=route[meeting?route.length-1:0];
  return {x,z,angle:meeting?gmSeat.yaw:0,walking:false,meeting};
 }
 const outbound=t<540;
 const phase=(outbound?t-535:635-t)*(route.length-1)/5;
 const index=Math.min(route.length-2,Math.floor(phase)),[x,z]=route[index],[u,v]=route[index+1];
 return {x:x+(u-x)*(phase-index),z:z+(v-z)*(phase-index),
  angle:Math.atan2(u-x,v-z)+(outbound?0:Math.PI),walking:true,meeting:false};
}
