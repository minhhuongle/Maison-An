import {PLAN_BOUNDS as B,FLOOR_CONFIG,storyBuilding,type Floor,type XY,type Rect} from './building';
import {wetWalk,rearAccess} from './wetPlan';
export const stair=storyBuilding.stairs;
export const lip=stair.x+stair.w/2, turn=stair.x-stair.w/2+1.67;
export const lowLane=stair.z+1.1, highLane=stair.z-1.1;
export const stairHole:Rect=[stair.x,stair.z,stair.w,stair.d];
export const stairStops=FLOOR_CONFIG;
export const lobbyPath:XY[]=[[9.25,-8.6],[11.76,-8.6],[11.76,lowLane]];
export const stairPath:XY[]=[[11.76,lowLane],[lip,lowLane],[turn,lowLane],[6.14,lowLane],[6.14,highLane],[turn,highLane],[lip,highLane],[11.76,highLane]];
export const stairIndex=(floor:Floor)=>stairStops.findIndex(f=>f.id===floor);
export const stairAt=(x:number,z:number)=>x<lip&&x>=5.3&&z<=-14.7&&z>=-19.3;
export function onRamp(x:number,z:number){
 return x>=5.56&&x<=lip&&z>=-19.02&&z<=-14.98&&(x<turn-.19||Math.abs(z-stair.z)>.27);
}
export function rampFraction(x:number,z:number){
 const q=Math.min(1,Math.max(0,(lip-x)/(lip-turn)))*.5;
 return z>stair.z?q:1-q;
}
export function sampleStair(index:number,x:number,z:number){
 const below=stairStops[index],above=stairStops[index+1],u=rampFraction(x,z);
 return {floor:(u===.5?z>stair.z:u<.5)?below.id:above.id,y:below.elevation+below.height*u};
}
export const rearBay=(_floor:Floor):Rect=>[-4,(B.back-10.56)/2,17.2,-10.56-B.back];
export const stairDoor:XY=[11.82,-13.91];
// true / false resolve the new core. Undefined delegates to the original room / lobby collision.
export function coreWalk(floor:Floor,x:number,z:number,_management:boolean,boardingA:boolean,boardingB:boolean){
 if(z>5.65)return;
 if(x<B.west+.28||x>B.east-.28||z<B.back+.28)return false;
 if(z< -19.05&&z> -19.66&&x>11.06)return rearAccess(floor);
 const bath=floor===8?undefined:wetWalk(floor,x,z);
 if(bath!==undefined)return bath;
 if(z< -10.34 && x>4.82){
  for(const [lift,inCar] of [[storyBuilding.lift,boardingA],[storyBuilding.staffLift,boardingB]] as const){
   if(Math.abs(x-lift.x)<1.31&&z> -13.29)return inCar&&Math.abs(x-lift.x)<.82&&z> -12.31;
  }
  if(z< -13.61&&z> -14.22)return Math.abs(x-stairDoor[0])<.78;
  if(z<=-14.22)return x>=lip&&z>=-19.05&&z< -14.94||x>lip+.25&&z>=-19.05;
  return x>=10.71;
 }
 if(floor!==5&&floor!==1){
  if(x>4.8&&z< -7.76)return true;
  return;
 }
 if(x>4.98&&z< -7.48)return true;
 if(floor===1&&x>5.02&&z< -4.45)return true;
 if(x>=7.99&&x<10.39&&z>=-7.61&&z< -3.7)return true;
 // Let the shared RF plan handle the glass walls, chairs and day-pass checks.
 if(floor===5&&x<=5&&z<=-7.75)return z< -21.62?false:undefined;
 if(floor!==1&&z<=-7.75&&x<=5){

  if(z> -10.23)return true;
  if(z< -10.23&&z> -10.84&&Math.abs(x+3.8)>.91)return false;

  return x> -12.27&&x<4.38&&z> -19.52;
 }
 if(x>10.91&&floor!==5)return z>=-7.57&&z<5.5;
}
function serviceRoute(){
 const points:{x:number;z:number;y:number;floor:Floor}[]=[];
 for(let i=0;i<stairIndex(2);i++){
  for(const [x,z] of stairPath)points.push({x,z,...sampleStair(i,x,z)});
 }
 return points;
}
export const serviceSteps=serviceRoute();
const descent=[
 {x:storyBuilding.lift.hall[0],z:storyBuilding.lift.hall[1],floor:2,y:stairStops[3].elevation},
 {x:11.76,z:-8.6,floor:2,y:stairStops[3].elevation},
 ...serviceSteps.slice().reverse(),
 {x:11.76,z:-8.6,floor:1,y:stairStops[0].elevation},
 {x:9.25,z:-8.35,floor:1,y:stairStops[0].elevation}
] as const;
const legs=descent.slice(1).map((b,i)=>{
 const a=descent[i],dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y;
 return {a,b,dx,dz,dy,len:Math.hypot(dx,dz,dy),yaw:Math.atan2(dx,dz)};
});
const length=legs.reduce((n,l)=>n+l.len,0);
export function stairsToLobby(fraction:number){
 let d=length*Math.max(0,Math.min(1,fraction));
 for(const l of legs){
  if(d<=l.len||l===legs.at(-1)){
   const t=Math.min(1,d/l.len);
   return {x:l.a.x+l.dx*t,z:l.a.z+l.dz*t,y:l.a.y+l.dy*t,floor:t<.5?l.a.floor:l.b.floor,yaw:l.yaw};
  }
  d-=l.len;
 }
 throw Error('Missing stair path');
}
