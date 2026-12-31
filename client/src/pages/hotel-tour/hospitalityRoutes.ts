import {storyBuilding as b, type XY} from './building';
import {mod} from './transit';
import type {Estate} from './estate';

export const SIDE_WEDDING_PORTAL_NODE:XY=[13.12,2];
export const ELEVATOR_LOBBY_NODE=b.lift.hall;
export const WEDDING_CORRIDOR_WAYPOINTS:XY[]=[SIDE_WEDDING_PORTAL_NODE,[11.7,2],[11.7,-8.58],[9.25,-8.58],[6.45,-8.58],ELEVATOR_LOBBY_NODE];
export const FORECOURT_DROP_OFF_QUEUE:XY[]=[[0,18.8],[-4.1,18.8],[-8.2,18.8],[-12,20]];
export const WEDDING_SIDE_DROP_OFF_QUEUE:XY[]=[[19.8,2],[19.8,6.2],[19.8,10.4]];
export const FRONT_DOOR:XY=[.52,17.49],SIDE_DOOR:XY=[18.52,2.52];
export const gate:XY=[-12,24.5];
export const bayXs=[7.6,10.31,13.02];
export const benches=[-17.4,-11.9,-6.4] as const;
export const clamp=(n:number)=>Math.max(0,Math.min(n,1));
export type Key=[number,number,number];
export function trace(path:Key[],time:number){
 let i=0;
 while(i<path.length-2&&time>=path[i+1][0])i++;
 const [t,x,z]=path[i],[end,a,c]=path[i+1],u=clamp((time-t)/(end-t));
 return {x:x+(a-x)*u,z:z+(c-z)*u,yaw:Math.atan2(a-x,c-z),walking:time>=t&&time<end&&(a!==x||c!==z)};
}
export const shifts=['BV 01 · Ca sáng','BV 02 · Ca chiều','BV 03 · Ca đêm'];
export function guardAt(minute:number,id:number){
 const age=mod(minute-360-id*480,1440),duty=age<480;
 const handoff=age>=1432||age>=480&&age<488;
 const route:Key[]=[[0,-14.48,-21.4],[5,-14.48,17],[7,-14.48,22.61],[8,-13.73,23.54]];
 const t=duty?8:age>=1432?age-1432:8-(age-480);
 const pose=trace(route,t);
 // Two parallel tracks at handover. Only the on-duty guard can lift the barrier.
 if(!duty){
  if(age>=1432)pose.x-=1.45*clamp(7.95-t);
  else pose.yaw+=Math.PI;
 }
 if(duty){pose.x=-13.73;pose.z=24.47;pose.yaw=1.08;}
 return {...pose,visible:duty||handoff,duty,night:id===2};
}
export const driveIn:Key[]=[[-4,-12,26.27],[-3.65,-12,26.26],[-3.2,-12,25.78],[-2.65,-12,24.5],[-2.1,-12,20],[-1.65,-10.4,18.8],[-1.31,-8.2,18.8],[-.65,-4.1,18.8],[0,0,18.8],[2,0,18.8],[3.5,10.3,18.8],[4,12,20.5],[5.25,12,25.72],[6,12,26.22]];
export const sideDrive:Key[]=[[-4,22.38,15],[-3.65,21,15],[-3.28,19.8,13.8],[-2.7,19.8,10.4],[-1.4,19.8,6.2],[0,19.8,2],[2,19.8,2],[3,19.8,-2.6],[3.35,21,-3.8],[4,22.38,-3.8]];
export function carAt(time:number,side=false){
 const pose=trace(side?sideDrive:driveIn,time);
 const door=clamp(Math.min(time,2-time)*3.4);
 // Queue bays cover the merge; yield to the main carriageway at both ends.
 return {...pose,door,velocity:pose.walking?1:0,visible:time>=-4&&time<=(side?4:6),yaw:time>=0&&time<=2?(side?Math.PI:Math.PI/2):pose.yaw};
}
export type Dispatch={at:number;pickup:boolean;id:string;car:number};
export function bookCar(jobs:Dispatch[],earliest:number,id:string,car:number,pickup:boolean){
 const at=Math.max(earliest,...jobs.map(j=>j.at+3));
 jobs.push({at,pickup,id,car});
 return at;
}
export function passengerProgress(now:number,at:number,leaving:boolean){
 const t=now-at;
 return leaving?{visible:t<1.53,u:clamp((t+6)/7.5)}:{visible:t>=.46,u:clamp((t-.46)/7.54)};
}
export function weddingRun(estate:Estate|undefined,t:number){
 const party=estate?.weddings.find(w=>w.start-35<=t&&t<w.end&&w.status!=='Hủy hôn'&&w.status!=='Tranh cãi');
 if(!party)return;
 const elapsed=t-party.start+35;
 return {time:mod(elapsed,40),hall:Math.floor(elapsed/40)%2,party};
}
export const eventWalk:Key[]=[[.46,...SIDE_DOOR],[1.4,17.41,2],[2.95,...SIDE_WEDDING_PORTAL_NODE],
 ...WEDDING_CORRIDOR_WAYPOINTS.slice(1).map(([x,z],i):Key=>[[3.5,7,7.9,9,9.38][i],x,z]),
 [10,...b.lift.cabin],[12,...b.lift.cabin],[12.7,...ELEVATOR_LOBBY_NODE],[13.25,5.78,-8.74],[16,5.78,-3.45]];
export function eventGuest(t:number,hall:number){
 const m=Math.min(16,t,36-t);
 const p=trace(eventWalk,m);
 if(hall===0&&m>12.7){
  p.x=6.45-12.23*clamp((m-12.7)/2);p.z=-9.51+6.06*clamp((m-14.7)/1.3);
  p.yaw=m<14.7?-Math.PI/2:0;
 }
 if(t>18)p.yaw+=Math.PI;
 if(m===16)p.walking=false;
 return {...p,visible:m>=.46,open:clamp(Math.min(m-2,4.6-m)*3),lift:clamp((m-10)/2),minute:m};
}

export function bridalCare(estate:Estate|undefined,t:number){
 const wedding=estate?.weddings.find(w=>w.start-55<=t&&t<w.end&&!['Hủy hôn','Tranh cãi'].includes(w.status));
 if(!wedding)return;
 const elapsed=t-wedding.start;
 if(elapsed<0||elapsed>=18&&mod(elapsed-18,48)<12)return wedding;
}
// T2 service kitchen → lift B → T3 centre aisle. Reverse along the same unobstructed path.
export function kitchenAt(estate:Estate|undefined,time:number){
 const w=estate?.weddings.find(e=>e.start-35<=time&&time<e.end&&e.status!=='Hủy hôn'&&e.status!=='Tranh cãi');
 if(!w)return;
 const age=time-w.start+35,n=Math.floor(age/40),t=age%40;
 const hall=(n+w.hall)%2,sign=hall?1:-1,row=n%5,z=-6.41+row*1.79;
 const path:Key[]=[[0,7.63,-6.2],[5,7.63,-6.2],[6,9.25,-6.2],[7.8,...b.staffLift.hall],
  [9,...b.staffLift.cabin],[11,...b.staffLift.cabin],[12,...b.staffLift.hall],
  [12.5,9.25,-8.66],[17.5,sign*5.78,-8.66],[20.8,sign*5.78,z],[21.4,sign*6.32,z],[22,sign*6.32,z]];
 const u=t<=22?t:44-t;
 const pose=trace(path,u);
 if(t>22)pose.yaw+=Math.PI;
 if(t<5)pose.yaw=Math.PI;
 const lift=clamp((u-9)/2);
 return {...pose,t,n,lift,door:clamp(Math.min(u-7.41,12.49-u,Math.abs(u-10)-.78)*3),
  loaded:t>=5&&t<21.4,delivered:t>=21.4,table:[sign*7.76,z] as XY};
}
