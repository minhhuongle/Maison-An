import assert from 'node:assert/strict';
import {offices,lunchPosition,rearFixtures} from '../src/pages/hotel-tour/pa01';
import {contained} from '../src/pages/hotel-tour/building';
import {Journey,distance,routeBetween} from '../src/pages/hotel-tour/journey';
import {storyBuilding,level,roomFloors,FLOOR_CONFIG as storyFloors,type Floor} from '../src/pages/hotel-tour/building';
import {paRooms,coreExclusionZone} from '../src/pages/hotel-tour/pa01';
import {doorWaypoints,facilities,roomCenters} from '../src/pages/hotel-tour/spine';
import {seats,boardroom} from '../src/pages/hotel-tour/executiveLayout';
import {seatingRoute,walkAttendee} from '../src/pages/hotel-tour/management/boardroomWalk';
import {Workspace} from '../src/pages/hotel-tour/management/simulation/workspace';

const observer=new Journey();
observer.view('panorama',undefined,'cut');
assert.equal(observer.get().section,'cut');
assert.equal(observer.observe({floor:0 as Floor}),false);
for(const {id} of storyFloors){
 assert.ok(observer.observe({floor:id}));
 assert.equal(observer.get().observation?.floor,id);
}
assert.ok(observer.observe());
assert.equal(observer.get().observation,undefined);
const [cx,cz,cw,cd]=coreExclusionZone;
for(const {rect:[x,z,w,d]} of paRooms)assert(Math.abs(x-cx)>=(w+cw)/2||Math.abs(z-cz)>=(d+cd)/2);
assert.equal(roomCenters.length,doorWaypoints.length);
for(const floor of [1,6,7,...roomFloors] as Floor[]){
 const w=new Journey();w.startManagement(true);w.observe();
 Object.assign(w.get(),{floor,stage:floor===1?'lobby':'corridor'});
 w.actor.at=[...storyBuilding.lift.hall];w.actor.y=level(floor).elevation;
 const destinations=doorWaypoints.filter(r=>r.floor===floor);
 for(const r of destinations){
  // A bend around a misplaced partition must not pass the straight-spine test.
  for(let i=0;i<=100;i++){
   const x=w.actor.at[0]+(r.approach[0]-w.actor.at[0])*i/100;
   assert(w.canWalk(x,r.approach[1]),'blocked spine '+r.name+' at '+x);
  }
  const path=routeBetween(w.actor.at,r.approach,([x,z])=>w.canWalk(x,z));
  assert(path.length&&distance(path.at(-1)!,r.approach)<.02,'door '+r.name);
 }
 if(floor===7)for(const side of [-1,1]){
  const back:[number,number]=[side*5.78,4.38];
  assert(!w.canWalk(side*5.78,3.78));
  const path=routeBetween(w.actor.at,back,([x,z])=>w.canWalk(x,z));
  assert(path.length&&distance(path.at(-1)!,back)<.02,'backstage wing '+side);
 }
 for(const a of facilities.filter(r=>r.floor===floor)){
  const [x,z]=a.door;
  assert(w.canWalk(x,z)&&w.canWalk(x,z-.45)&&w.canWalk(x,z+.45),a.name);
 }
 console.log('T'+level(floor).label, destinations.length,'approaches');
}
// Start beside the lifts on every level. Exercise the same route, cabin,
// door motor and chair transition used by the quick-call UI.
for(const floor of [1,6,7,...roomFloors,5] as Floor[]){
 const w=new Journey();w.startManagement(true);
 Object.assign(w.get(),{floor,stage:floor===1?'lobby':floor===5?'roof':'corridor'});
 w.actor.at=[...storyBuilding.staffLift.hall];w.actor.y=level(floor).elevation;
 w.setManagementScene('prepare');w.guideMeeting();
 for(let tick=0;tick<1200&&!w.get().executiveSeated;tick++)w.update(.05);
 assert(w.get().executiveSeatId==='GM','GM from '+level(floor).label+' '+w.actor.at);
}
const visitor=new Journey();visitor.startManagement(true);visitor.observe();
Object.assign(visitor.get(),{management:false,staffRole:undefined,checkedIn:true,keycard:true,roomId:'701',assigned:4});
for(const up of [true,false]){
 for(let i=0;i<7;i++){
  visitor.climb(up);
  for(let tick=0;tick<720&&visitor.get().destination;tick++)visitor.update(1/30);
  assert.equal(level(visitor.get().floor).label,up&&i===6?'RF':String(up?i+2:7-i));
  if(visitor.get().floor===6)assert(!visitor.canWalk(1,-9),'Guest must not enter T2 offices');
 }
}
console.log('GM from T1–T7 + RF, guest stair access up/down, T2 restricted OK');
const board=new Workspace();board.setProfile('Directeur','Giám đốc',535);board.quickMeeting();board.prepare();
const roster=board.live!.seats;
console.log('call',roster);assert.equal(roster.length,7);
const w=new Journey();w.startManagement(true);w.setExecutiveRoster(roster,[]);w.guideMeeting();w.setManagementScene('prepare');
const walkers=roster.map((agent,i)=>{
 const seat={...seats[1+Math.floor(i/2)+(i%2)*6],agent},route=seatingRoute(seat);
 assert(route.length>1);
 return {seat,route,length:route.slice(1).reduce((s,b,j)=>s+distance(route[j],b),0),progress:{distance:-1}};
});
for(const phase of ['prepare','depart'] as const){
 w.setManagementScene(phase);
 for(let tick=0;tick<1600;tick++){
  w.update(.05);
  if(w.get().floor!==6)continue;
  walkers.forEach(({seat,route,length,progress},i)=>{
    const status=walkAttendee(w,seat,i,progress,route,length,.05);
    if(status&&status.traveled>=length+1.8)w.markExecutiveSeated(seat.agent);
  });
 }
 console.log(phase,w.get().executiveSeatId,w.executiveReady.size,walkers.map(a=>a.progress.distance.toFixed(1)));
 if(phase==='prepare'){
  assert(w.get().executiveSeatId==='GM'&&w.meetingDoor.open&&w.executiveReady.size===7);
  board.inside=true;board.ready=w.executiveReady;board.start();
  for(const id of roster){board.send('Báo cáo tiến độ hôm nay',[id],false);assert(board.data.messages.some(r=>r.from===id&&r.meeting===board.live?.id),id);}
  board.end();assert(!board.live);
 }else assert(walkers.every(a=>a.progress.distance<0),'blocked exit at '+boardroom.door);
}
console.log('Spine, floor selection, quick meeting, reports and exit OK');

// Sample the outbound and return journeys, including staggered departures.
// The linen store has shelves and carts instead of desks.
for(const o of offices)for(let tick=0;tick<=900;tick++){
 const at=720+tick/10;
 const points=o.stations.map(st=>lunchPosition(o.index,st.slot,at));
 const obstacles=o.index===0?rearFixtures:o.stations.map(st=>st.desk);
 points.forEach(({x,z},i)=>{
  assert(contained(x,z,o.rect,-.21),o.name+' wall '+i);
  assert(!obstacles.some(r=>contained(x,z,r,.21)),o.name+' fixture '+i+' at '+at);
  for(let j=0;j<i;j++)assert(Math.hypot(points[j].x-x,points[j].z-z)>.55,o.name+' overlap '+i+' / '+j+' at '+at);
 });
}
console.log('Lunch paths OK',offices.reduce((n,o)=>n+o.stations.length,0));
