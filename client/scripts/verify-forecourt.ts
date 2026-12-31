import assert from 'node:assert/strict';
import {cameraObstructions} from '../src/pages/hotel-tour/cameraCollision';
import {Vector3} from 'three';
import {guardAt,shifts,eventGuest,carAt,kitchenAt,bridalCare,passengerProgress,bookCar,type Dispatch,FORECOURT_DROP_OFF_QUEUE,WEDDING_SIDE_DROP_OFF_QUEUE,WEDDING_CORRIDOR_WAYPOINTS} from '../src/pages/hotel-tour/hospitalityRoutes';
import {estateAt} from '../src/pages/hotel-tour/estate';
import {Journey} from '../src/pages/hotel-tour/journey';
import {TRAFFIC_NODES} from '../src/pages/hotel-tour/transit';
import {level,storyBuilding as b} from '../src/pages/hotel-tour/building';
assert.equal(TRAFFIC_NODES[1].front,28.8);
for(let i=0;i<1440*12;i++){
 const now=i/12,team=shifts.map((_,id)=>guardAt(now,id)),active=team.filter(a=>a.duty);
 assert.equal(active.length,1);
 assert.equal(team.indexOf(active[0]),now<360||now>=1320?2:now<840?0:1);
 for(const waiting of team.filter(a=>!a.duty&&a.visible))assert(Math.hypot(waiting.x-active[0].x,waiting.z-active[0].z)>.68);
}
console.log('17,280 guard samples: exactly one at the gate, handovers OK');
const jobs:Dispatch[]=[];
for(let i=0;i<18;i++)bookCar(jobs,4,'t'+i,i,i%2===1);
let minimum=Infinity;
for(let i=0;i<=6300;i++){
 const now=i/100;
 const cars=jobs.map(j=>carAt(now-j.at)).filter(c=>c.visible);
 for(let j=1;j<cars.length;j++)minimum=Math.min(minimum,Math.hypot(cars[j].x-cars[j-1].x,cars[j].z-cars[j-1].z));
 for(const side of [false,true]){
  const t=now-5,c=carAt(t,side);
  if(c.visible){
   const limit=side?TRAFFIC_NODES[1].x:TRAFFIC_NODES[1].front;
   assert((side?c.x:c.z)+1.58<limit-.8);
  }
  if(c.door>0)assert.equal(c.velocity,0);
  if(t>=.46&&t<=1.53)assert(c.door>.99);
 }
}
assert(minimum>3.2,'cars too close '+minimum);
for(const [side,queue] of [[false,FORECOURT_DROP_OFF_QUEUE],[true,WEDDING_SIDE_DROP_OFF_QUEUE]] as const){
 for(const [x,z] of queue)assert(Array.from({length:401},(_,i)=>carAt(i/100-4,side)).some(p=>Math.hypot(x-p.x,z-p.z)<.04));
}
assert(!passengerProgress(3.2,3,false).visible&&passengerProgress(3.5,3,false).visible);
assert(passengerProgress(4.51,3,true).visible&&!passengerProgress(4.54,3,true).visible);
console.log('Door interlock and 18 queued transfers, min centre distance',minimum);
const world=new Journey();
world.startDirector();
const walls=cameraObstructions(world.get());
const blocked=(z:number,y:number)=>walls.some(box=>box.containsPoint(new Vector3(level(1).width/2,y,z)));
assert(!blocked(2,1.55)&&blocked(2,3)&&blocked(.5,1.55)&&blocked(3.5,1.55));
for(const p of WEDDING_CORRIDOR_WAYPOINTS.slice(1))assert(world.canWalk(...p),'Blocked corridor '+p);
assert.deepEqual([eventGuest(9.38,1).x,eventGuest(9.38,1).z],b.lift.hall);
for(const hall of [0,1]){
 assert(eventGuest(2.95,hall).open>.99);
 assert(eventGuest(13,hall).lift===1&&eventGuest(29,hall).lift===0);
 assert(!eventGuest(35.6,hall).visible);
}
for(const f of [7,1,7,1]){
 assert(world.weddingPassage());
 let seenShaft=false;
 for(let i=0;i<1500&&(world.get().floor!==f||world.inWeddingPassage);i++){
  world.update(1/30);
  if(world.inWeddingPassage && world.actor.y===level(f).elevation)assert.equal(world.get().floor,f);
  if(world.actor.y>level(1).elevation+.3&&world.actor.y<level(7).elevation-.3){
   assert(Math.hypot(world.actor.at[0]-b.lift.cabin[0],world.actor.at[1]-b.lift.cabin[1])<.01);
   seenShaft=true;
  }
 }
 for(let i=0;i<15;i++)world.update(.18);
 if(f===1)assert(world.actor.at[0]>16 && world.canWalk(...world.actor.at));
 assert.equal(world.get().stage,f===7?'corridor':'arrival');
 assert.equal(world.get().floor,f);assert(!world.inWeddingPassage);assert(seenShaft);assert(!world.get().keycard);
}
const event=estateAt('wedding-test',510);
for(const t of [505,511,515,520,527,535,544]){const s=kitchenAt(event,t)!;assert(s);
 if(t===511)assert(s.loaded);
 if(t===515)assert(s.lift===.5&&s.door===0);
 if(t===527)assert(s.delivered&&s.lift===1&&!s.loaded);
 if(t===544)assert.equal(s.lift,0);
}
assert(bridalCare(event,535));assert(!bridalCare(event,544));assert(bridalCare(event,559));
console.log('Event route both ways, bridal care, T2 prep to T3 delivery and return OK');