import {PLAN_BOUNDS as B,type XY} from './building';

export const WORLD_BOUNDS={west:-265,east:339,north:-228,south:112};
export const BUILDING_COLLISION_BOX={left:B.west-8,right:B.east+8,top:B.back-8,bottom:B.front+8};
export const DROP_OFF_QUEUE:XY[]=[[0,33.2],[5,33.2],[10,33.2]];
export const EXTERIOR_PORTAL_NODE:XY[]=[[.52,17.49],[.36,16.64],[.36,14.21],[.36,11.29],[.36,5.9],[.36,.9]];
export const hubs=['airport','marina','coach'] as const;
export type Hub=typeof hubs[number];
export const terminals:Record<Hub,{x:number;z:number;yaw:number;stop:number;name:string}>={
 airport:{x:-146,z:-63.3,yaw:Math.PI/2,stop:5,name:'Sân bay Quốc tế'},
 coach:{x:0,z:-159.8,yaw:0,stop:10,name:'Bến xe khách liên tỉnh'},
 marina:{x:146,z:-63.3,yaw:-Math.PI/2,stop:15,name:'Bến tàu & Cảng du thuyền'}
};
export const TRAFFIC_NODES=[{x:terminals.marina.x,front:DROP_OFF_QUEUE[0][1],back:terminals.coach.z},
 {x:B.east+11.8,front:B.front+22.8,back:B.back-11.8}];
export const vehicleSpacing=6, MAX_ACTIVE_WORLD_AGENTS=32;
export const mod=(a:number,n:number)=>(a%n+n)%n;
type Segment=[number,number,number,number];
const axle=1.45;
export const vehicleLength=3.25;
const clearance=4.1,headway=8.9;
const cycle=5;
const amber=.14;
const brake=.12;
export const lanes=TRAFFIC_NODES.map(({x,front,back},lane)=>{
 const h=front-back,length=4*x+2*h,stride=length/20;
 // Clockwise distance from the hotel drop-off, in unscaled plan metres.
 const corners=[x,x+h,3*x+h,3*x+2*h];
 const signs=corners.map((centerS,i)=>{
   const cx=i<2?-x:x,cz=i===0||i===3?front:back;
   const stopLineS=centerS-clearance;
   const target=stopLineS-vehicleLength/2-.18;
   return {intersectionId:lane+'-'+i,centerS,stopLineS,target,vehicleLength,
    intersectionBounds:[cx-3,cz-3,cx+3,cz+3] as const,
    x:cx,z:cz,angle:[-Math.PI/2,Math.PI,Math.PI/2,0][i],
    arrival:target/stride,offset:mod(i*2+lane,cycle),release:lane?.74:.32};
 });
 return {x,front,back,h,length,stride,signs};
});
export type Signal=typeof lanes[number]['signs'][number];
export function lightAt(t:number,sign:Signal){
 const phase=mod(t-sign.arrival-sign.offset+.36,cycle);
 return phase<amber?'amber':phase<sign.release+.36?'red':'green';
}
// Each directed traffic segment ends at the corresponding signal. The
// remaining segments feed the two rings but have no through fleet.
const [outer,inner]=TRAFFIC_NODES;
export const ROAD_SPLINES=lanes.flatMap(({x,front,back,signs})=>{
 const segments:Segment[]=[[x,front,-x,front],[-x,front,-x,back],[-x,back,x,back],[x,back,x,front]];
 return segments.map((segment,i)=>Object.assign(segment,signs[i]));
});
export const feeders:Segment[]=[[-outer.x,inner.back,-inner.x,inner.back],[inner.x,inner.back,outer.x,inner.back],[0,outer.back,0,inner.back],
 ...[-1,1].map((side):Segment=>[side*49.98,-36,side*49.98,16])];

// A deterministic distance curve for the leading bumper. Constant braking,
// hold and cubic recovery join at the same position and velocity. No mutable
// queue or timeouts survive a seek. Recovery ends before the next taxi stop.
function leader(t:number,release:number){
 if(t<=-brake)return t;
 if(t<brake)return -((brake-t)**2)/(4*brake);
 if(t<=release)return 0;
 const duration=release>.4?1.52:.94;
 const end=duration+release;
 if(t>=end)return t;
 const u=(t-release)/duration;
 return u*u*((3*end-duration)+(duration-2*end)*u);
}
export function mustBrake(progress:number,sign:Signal,t:number){
 const nose=progress+sign.vehicleLength/2;
 const [left,back,right,front]=sign.intersectionBounds;
 const radius=sign.angle===0||sign.angle===Math.PI?(front-back)/2:(right-left)/2;
 return nose<=sign.stopLineS&&progress<sign.centerS-radius&&lightAt(t,sign)!=='green';
}
export function trafficAt(minute:number,index:number,lane=0){
 const route=lanes[lane],{length,stride}=route;
 const free=mod(minute+index,20)*stride;
 let progress=free,stopState:'cruise'|'braking'|'line'|'queue'|'restart'='cruise';
 let queueTimer=0,intersectionId='';
 for(const sign of route.signs){
   const dt=(mod(free-sign.target+length/2,length)-length/2)/stride;
   // Identify the leader reaching this approach during the red phase.
   const behind=mod(Math.round(minute-dt-sign.arrival)-sign.offset,cycle);
   const reaction=behind*.09;
   const age=dt+behind-reaction;
   if(age<=-brake||age>=sign.release+1.52)continue;
   const atBrake=minute-age-reaction-brake;
   if(!mustBrake(sign.target-brake*stride,sign,atBrake))continue;
   // Followers see a delayed leader, never a red light in the middle of a
   // crossing. Clamp only when the following distance would be too short.
   const bound=leader(age,sign.release)*stride-behind*headway;
   const gap=dt*stride-bound;
   const easing=behind?1.05:0;
   if(gap<=-easing)continue;
   const delay=gap>=easing?gap:(gap+easing)**2/(4*easing);
   if(free-delay>=progress)continue;
   progress=free-delay;intersectionId=sign.intersectionId;
   const held=age>=brake&&age<sign.release&&gap>=easing;
   if(held)progress=sign.target-behind*headway;
   stopState=held?(behind?'queue':'line'):age<sign.release?'braking':'restart';
   queueTimer=held?age-brake:0;
 }
 return {progress:mod(progress,length),stopState,queueTimer,intersectionId};
}
export function vehicleAt(minute:number,index:number,lane=0){
 const {x,front,back,h,length}=lanes[lane];
 const {progress,stopState}=trafficAt(minute,index,lane);
 function onRoad(distance:number):XY{
  const d=mod(distance+x,length);
  if(d<2*x)return [x-d,front];
  if(d<2*x+h)return [-x,front-(d-2*x)];
  if(d<4*x+h)return [-x+(d-2*x-h),back];
  return [x,back+(d-4*x-h)];
 }
 const a=onRoad(progress-axle),b=onRoad(progress+axle);
 const px=(a[0]+b[0])/2,pz=(a[1]+b[1])/2;
 return {x:px,z:pz,yaw:Math.atan2(b[0]-a[0],b[1]-a[1]),stopped:stopState==='line'||stopState==='queue'};
}
export function clearsHotel(x:number,z:number,half=1.9){
 const b=BUILDING_COLLISION_BOX;
 return x+half<b.left||x-half>b.right||z+half<b.top||z-half>b.bottom;
}
export type Transfer={id:string;name:string;people:number;hub:Hub;start:number;board:number;end:number;car:number;returning:boolean};
export function transfer(id:string,name:string,people:number,hub:Hub,start:number,returning=false):Transfer{
 const stop=terminals[hub].stop,board=start+(returning?0:5);
 return {id,name,people,hub,start,board,returning,car:mod((returning?0:stop)-board,20),end:board+(returning?stop:20-stop)};
}
export function recycleAgent(t:Transfer,minute:number){
 return t.returning&&minute>=t.end+4;
}
export const precincts={hospital:-84,police:72,market:103} as const;
export const civicZ=46;
const civicView=(x:number,cut=false)=>({eye:[x+2.24,cut?8.78:15,cut?26.2:22],aim:[x+2.24,6.92,civicZ]});
export const sectionCameras={
 plant:{eye:[0,19,76],aim:[0,2,100]},
 land:{eye:[9,6.7,86.5],aim:[9,5.8,68]},
 panorama:{eye:[0,25.8,43.8],aim:[0,15.7,-3]},
 airport:{eye:[-127,14.5,-59.6],aim:[-158,10.3,-59.6]},
 marina:{eye:[134,11,-66],aim:[158,4.9,-66]},
 coach:{eye:[-2.7,10,-146],aim:[-2.7,5,-171]},
 rail:{eye:[72,10,-146],aim:[72,5,-171]},
 hospital:civicView(precincts.hospital,true),police:civicView(precincts.police,true),market:civicView(precincts.market,true)
};
export const cityCameras={
 plant:{eye:[-29,24,61],aim:[0,1,95]},
 land:{eye:[0,298,38],aim:[0,0,-12]},
 hospital:civicView(precincts.hospital),police:civicView(precincts.police),market:civicView(precincts.market),
 airport:{eye:[-120,56,-42],aim:[-176,2,-63.3]},
 marina:{eye:[119,52,-84],aim:[178,2,-63.3]},
 rail:{eye:[92,27,-143],aim:[75,2,-172]},
 coach:{eye:[14,35,-139],aim:[0,1,-179]},
 roads:{eye:[34,25,44],aim:[6,2,14]},
 panorama:{eye:[36,34,69],aim:[0,21,-7]}
} as const;
export type CityCamera=keyof typeof cityCameras;
export function isCityCamera(id:string):id is CityCamera{return Object.prototype.hasOwnProperty.call(cityCameras,id)}
