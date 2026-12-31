import assert from 'node:assert/strict';
import {Journey} from '../src/pages/hotel-tour/journey';
import {stairStops,stairPath,sampleStair,lowLane,highLane} from '../src/pages/hotel-tour/coreLayout';
import {level,storyBuilding,physicalFloor} from '../src/pages/hotel-tour/building';
import {ELEVATOR_CORE_CONFIG as axis} from '../src/pages/hotel-tour/building';
import {publicBaths,wetPartitions} from '../src/pages/hotel-tour/wetPlan';
import {routeBetween,distance} from '../src/pages/hotel-tour/journey';
for(const lift of [storyBuilding.lift,storyBuilding.staffLift]){
 assert.equal(lift.z,axis.z);assert.equal(lift.facingAngle,axis.facingAngle);
 assert.equal(lift.doorZ,axis.z+axis.doorOffset);
}
const director=new Journey();director.startDirector();
assert.deepEqual(director.actor.at,storyBuilding.entrance.outside);
assert.equal(director.get().camera,'follow');assert(!director.get().observation);
director.setManagementScene('prepare');director.guideMeeting();
for(let t=0;t<2500&&!director.get().executiveSeated;t++)director.update(.05);
assert.equal(director.get().executiveSeatId,'GM',JSON.stringify(director.actor.at));
for(const r of publicBaths){
 const walls=wetPartitions(r.floor);
 const visitor=new Journey();visitor.startManagement(true);visitor.observe();
 Object.assign(visitor.get(),{floor:r.floor,stage:r.floor===1?'lobby':r.floor===5?'roof':'corridor'});
 const dest:[number,number]=[r.x,r.z+r.s];
 const path=routeBetween(storyBuilding.lift.hall,dest,([x,z])=>visitor.canWalk(x,z)&&!walls.some(([u,v,w,d])=>Math.abs(u-x)<w/2+.13&&Math.abs(v-z)<d/2+.13));
 assert(path.length&&distance(path.at(-1)!,dest)<.1,'WC '+r.floor+' '+r.name);
}
const w=new Journey();
w.startManagement(true);
assert.equal(w.get().observation?.floor,1);
w.observe();
function walk(label:string) {
 let prev=w.actor.y;
 for(let i=0;i<720;i++){
  w.update(1/30);
  assert(Math.abs(w.actor.y-prev)<.13,'jump '+label+' '+w.actor.y+' vs '+prev);
  prev=w.actor.y;
  if(!w.get().destination)break;
 }
 assert(!w.get().destination,label+JSON.stringify(w.actor));
}
for(const up of [true,false]){
 for(let k=0;k<stairStops.length-1;k++){
  const i=up?k:stairStops.length-1-k,floor=stairStops[i+(up?1:-1)];
  w.climb(up);
  walk('stairs '+i);
  assert.equal(w.get().floor,floor.id,JSON.stringify(w.actor));
  assert.equal(w.actor.y,floor.elevation);
  console.log('Landed',physicalFloor[w.get().floor],w.actor.at,w.actor.y);
 }
}
for(const p of stairPath)assert.ok(Number.isFinite(sampleStair(1,...p).y));
w.walk([11.7,lowLane]);walk('start');
function key(yaw:number,axis:number,goal:number){
 w.actor.look=yaw;w.keys.add('w');
 for(let i=0;i<145&&Math.abs(w.actor.at[axis]-goal)>.08;i++)w.update(1/30);
 w.keys.clear();
 assert(Math.abs(w.actor.at[axis]-goal)<.11,JSON.stringify(w.actor));
}
key(-Math.PI/2,0,6.18);key(Math.PI,1,highLane);key(Math.PI/2,0,11.76);
assert.equal(w.get().floor,6);
key(-Math.PI/2,0,6.18);key(0,1,lowLane);key(Math.PI/2,0,11.76);
assert.equal(w.get().floor,1);
for(const lift of [storyBuilding.lift,storyBuilding.staffLift]){
 w.walk(lift.hall);walk('lobby');for(let n=0;n<10;n++)w.update(1/30);
 assert.equal(w.get().focus,lift===storyBuilding.lift?'lift-call':'staff-reader');
}
for(const f of stairStops)assert.deepEqual([level(f.id).width,level(f.id).depth],[26.4,30.4]);
console.log('Ramp continuity, keyboard return, extended floor plates, A/B priority OK');

import {stairsToLobby} from '../src/pages/hotel-tour/coreLayout';
import {dispatch,newWork,cabinLeg,drive,place} from '../src/pages/hotel-tour/management/simulation/officeWork';
const seen=new Set<number>();
for(let n=0;n<=1000;n++){
 const p=stairsToLobby(n/1000);
 seen.add(p.floor);
 if(n>0){
  const q=stairsToLobby((n-1)/1000);
  assert(Math.hypot(p.x-q.x,p.z-q.z,p.y-q.y)<.09);
  assert(p.y<=q.y+.0001);
 }
}
assert.deepEqual([...seen],[2,7,6,1]);
const jobs=newWork(0),repair=dispatch('repair',0,'A38','A39');
jobs.busyUntil=500;
for(let tick=1;tick<=90&&!repair.finished;tick++){
 drive(repair,jobs,tick);
 assert(!cabinLeg(repair));
}
assert.ok(repair.finished);
assert.equal(place(repair).floor,2);
assert.equal(repair.boardingAt,undefined);
console.log('Guest descent T4 to T1 and engineering trip with lifts occupied OK');

import {Delivery} from '../src/pages/hotel-tour/delivery';
const freight=new Delivery();
for(let i=0;i<300;i++)freight.update(.05,[10.6,-8.95],true);
assert.equal(freight.phase,'ramp');assert.ok(freight.blocked);assert.equal(freight.door,1);
for(let i=0;i<300;i++)freight.update(.05,[6,0],false);
assert.equal(freight.phase,'wait');assert.equal(freight.door,1);
for(let i=0;i<500;i++)freight.update(.05,[6,0],true);
assert.equal(freight.phase,'delivered');assert.equal(freight.door,0);
console.log('Loading ramp, clearance, wait and delivery OK');

// Supply intersections as the pointer handler would, including direction
// changes on the flat section and targets partway along a flight.
for(const target of [[8.4,lowLane],[6.14,-17],[8.4,highLane],[11.5,highLane],
                     [8.4,highLane],[6.14,-17],[8.4,lowLane],[11.5,lowLane]] as [number,number][]){
 w.walkStairs(0,target);
 walk('tread '+target.join(','));
 assert(Math.hypot(w.actor.at[0]-target[0],w.actor.at[1]-target[1])<.08);
}
assert.equal(w.get().floor,1);
console.log('Eight individual tread, landing and exit targets OK');
