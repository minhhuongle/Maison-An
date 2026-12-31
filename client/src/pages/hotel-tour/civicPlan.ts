import {patrolMinute} from './custody';
import {SITE_SCALE,type XY} from './building';
import {civicZ,precincts,TRAFFIC_NODES,ROAD_SPLINES as ring,feeders} from './transit';

export type Venue=keyof typeof precincts;
export const venues=Object.keys(precincts) as Venue[];
// Axis-aligned road centrelines in the same metres as taxi routes.
const [outer]=TRAFFIC_NODES;
export const ROAD_SPLINES=[...ring,...feeders];
export const villas=[-125,-110,-60,124].map(x=>({x,z:43}));
export function lotScale(x:number,z:number,width:number,depth:number){
 // Reserve the carriageway, kerb and 0.4m of sidewalk before expanding a plot.
 let cap=SITE_SCALE;
 for(const [x1,z1,x2,z2] of ROAD_SPLINES){
   const dx=Math.max(0,Math.min(x1,x2)-x,x-Math.max(x1,x2))-4.2,dz=Math.max(0,Math.min(z1,z2)-z,z-Math.max(z1,z2))-4.2;
   cap=Math.min(cap,Math.max(dx*2/width,dz*2/depth)*SITE_SCALE);
 }
 return Math.max(0,cap)/SITE_SCALE;
}
export const landScale=(id:Venue)=>lotScale(precincts[id],civicZ,19,12);
export const emergencyBay=civicZ-8;
const clamp=(t:number)=>Math.min(1,Math.max(0,t));
export function incidentAt(id:Venue,minute:number,conflict?:number){
 const t=(minute%1440+1440)%1440;
 const raid=t>=patrolMinute&&t<patrolMinute+30;
 const elapsed=raid?t-patrolMinute:conflict===undefined?-1:t-conflict;
 const active=id!=='market'&&elapsed>=0&&elapsed<30;
 const travel=clamp((elapsed-3)/6),approach=clamp((elapsed-9)/2);
 const entry=clamp((elapsed-11)/8);
 return {active,raid,elapsed,entry,
  vehicle:[Math.sign(precincts[id])*6*(1-travel)+(precincts[id]+4.3)*travel,
   outer.front+1.02*(1-approach)+(emergencyBay-outer.front)*approach] as XY,
  phase:!active?'standby':elapsed<3?'dispatch':elapsed<11?'transit':elapsed<19?'admission':'inside'};
}
// Approach from the vehicle bay and centre the stretcher before the doorway.
export function admission(u:number):XY{
 return [-2.6*(1-clamp(u*6)),7.15-clamp((u-.16)/.84)*9.75];
}
export function shopper(minute:number,i:number){
 const path:XY[]=[[0,6.9],[0,2],[0,-3],[-2.3,-3],[-2.3,2.2],[-.9,3],[-.9,6.9]];
 const t=((minute+i*5)%20+20)%20;
 const n=t<11?t*4/11:t<15?4:4+(t-15)*2/5;
 const k=Math.floor(n),a=path[k],b=path[k+1];
 return {x:a[0]+(b[0]-a[0])*(n-k),z:a[1]+(b[1]-a[1])*(n-k),
  heading:n===4?-Math.PI/2:Math.atan2(b[0]-a[0],b[1]-a[1]),paying:n===4};
}
