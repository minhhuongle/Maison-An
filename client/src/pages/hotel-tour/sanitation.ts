import {mod} from './transit';

export const sanitationWorkers=10,plantOperators=5;
export const plantPosts=[
  {duty:'weigh',from:19,to:14,z:98.1},
  {duty:'sort',from:9.4,to:6.35,z:98.4},
  {duty:'isolate',from:4.75,to:1.6,z:98.4},
  {duty:'generate',from:-2.2,to:-8.9,z:98.1},
  {duty:'filter',from:-13.2,to:-19.6,z:98.5}
] as const;
export type Load='EMPTY'|'PARTIAL'|'FULL'|'DUMPING';
export const plant={x:0,z:99,dock:93,rest:93.74};
export const binBay=(i:number)=>(i-4.5)*3;
export const serviceLane=(i:number)=>85.95+Math.min(i,9-i)*1.28;
export const pickup=(i:number)=>Math.sign(i-4.5)*(45+Math.abs(i-4.5)*21);
export const nightShift=(minute:number)=>mod(minute,1440)>=1320||mod(minute,1440)<360;
export type BinState='rest'|'depart'|'collect'|'return'|'unload'|'home';
export function binRoute(i:number){
  const bay=binBay(i),z=serviceLane(i),target=pickup(i);
  return {i,bay,z:plant.rest,x:bay,lane:z,target,yaw:Math.PI,state:'rest' as BinState,
    fill:0,load:'EMPTY' as Load,tip:0,delivered:0,walking:false,trash:0,binX:bay,binZ:plant.dock};
}
export type BinRoute=ReturnType<typeof binRoute>;
const mix=(a:number,b:number,k:number)=>a+(b-a)*k;

// Five two-way routes on each side of the reception yard. Farther bays
// turn first so no pair of trolleys crosses on the outer promenade.
export function sanitationAt(r:BinRoute,minute:number){
  const elapsed=mod(minute-1320,1440),side=Math.sign(r.target);
  const rounds=3,duration=480/rounds;
  const t=elapsed%duration;
  r.delivered=elapsed>=482?0:Math.min(rounds,Math.floor(elapsed/duration));
  r.fill=0;r.yaw=Math.PI;r.x=r.bay;r.z=plant.rest;
  r.walking=false;r.state='rest';r.trash=0;
  if(elapsed>=480){
    if(elapsed<481){
      r.state='home';r.walking=true;r.yaw=0;
      r.x+=.88*Math.sin(Math.PI*(elapsed-480));
      r.z=mix(plant.dock-.74,plant.rest,elapsed-480);
    }
  }else{
    r.walking=true;
    if(t<6){
      r.state='depart';r.trash=3;
      r.z=mix(plant.rest,r.lane,t/6);
    }else if(t<76){
      r.yaw=side*Math.PI/2;
      const fraction=(t-6)/70;
      r.x=mix(r.bay,r.target,fraction);r.z=r.lane;
      r.state='collect';
      r.fill=Math.min(3,Math.floor(fraction*3.2));
      r.trash=3-r.fill;
    }else if(t<150){
      r.state='return';r.fill=3;
      r.x=mix(r.target,r.bay,(t-76)/74);r.z=r.lane;r.yaw=-side*Math.PI/2;
    }else if(t<156){
      r.state='return';r.fill=3;r.yaw=0;
      r.z=mix(r.lane,plant.dock-.74,(t-150)/6);
    }else{
      r.state='unload';r.walking=false;r.yaw=0;
      r.z=plant.dock-.74;
      r.fill=Math.ceil(3*Math.max(0,158-t)/2);
      // Walk around the parked cart before pushing back out.
      if(t>158&&elapsed<478){
        r.walking=true;
        r.yaw=(t-158)*Math.PI/2;
        r.x-=.74*Math.sin(r.yaw);r.z=plant.dock-.74*Math.cos(r.yaw);
      }
    }
  }
  // Sweep the handle around each bend instead of flipping the cart a
  // full 180 degrees in a single frame at the end of the promenade.
  if(elapsed<480){
    const turn=(start:number,angle:number,arc:number)=>{
      const u=Math.max(0,Math.min(1,(t-start+.5)));
      return angle+arc*u*u*(3-2*u);
    };
    if(Math.abs(t-6)<.5)r.yaw=turn(6,side*Math.PI,-side*Math.PI/2);
    if(Math.abs(t-76)<.5)r.yaw=turn(76,side*Math.PI/2,-side*Math.PI);
    if(Math.abs(t-150)<.5)r.yaw=turn(150,-side*Math.PI/2,side*Math.PI/2);
  }
  // Reconstruct from the clock so seeking, pausing and recovery never
  // replay a delivery. Only the two-minute discharge occupies the hopper.
  const tipping=r.state==='unload'&&t<158;
  r.tip=tipping?(t-156)/2:0;
  r.load=tipping?'DUMPING':r.fill===3?'FULL':r.fill?'PARTIAL':'EMPTY';
  const parked=r.state==='home'||r.state==='rest';
  r.binX=parked?r.bay:r.x+.74*Math.sin(r.yaw);
  r.binZ=parked?plant.dock:r.z+.74*Math.cos(r.yaw);
}
