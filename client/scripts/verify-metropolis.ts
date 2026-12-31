import assert from 'node:assert/strict';
import {BUILDING_WIDTH,BUILDING_DEPTH,FLOOR_CONFIG,PLAN_BOUNDS,SITE_SCALE,level} from '../src/pages/hotel-tour/building';
import {terminals,hubs,TRAFFIC_NODES,vehicleAt,clearsHotel,mod} from '../src/pages/hotel-tour/transit';
import {towPlane,timetable,passengerAt,offset,vehicleTrip} from '../src/pages/hotel-tour/timetable';
import {guardAt} from '../src/pages/hotel-tour/hospitalityRoutes';
import {lightingAtMinute} from '../src/pages/hotel-tour/showcaseState';
assert.equal(FLOOR_CONFIG.length,8);
assert.equal(BUILDING_WIDTH,26.4*1.35);
assert.equal(BUILDING_DEPTH,30.4*1.35);
for(const hub of hubs){
 const node=terminals[hub];
 assert(Math.hypot(node.x,node.z-PLAN_BOUNDS.centerZ)*SITE_SCALE>=140);
 const states=new Set<string>();
 for(let m=0;m<1440;m++){
  const item=timetable(hub,m);
  assert.deepEqual(timetable(hub,m+1440).rows,item.rows);
  assert(item.count>=2&&item.count<=5);
  states.add(item.rows[0].status);
  for(let j=0;j<item.count;j++)if(passengerAt(item.phase,j).visible)assert(item.phase<12);
  if(mod(m-offset[hub],18)===0)assert.equal(item.phase,0);
 }
 for(let tick=0;tick<1800;tick++){
  const phase=tick/100,travel=vehicleTrip(hub,phase);
  const {x,y,z}=travel;
  assert([x,y,z,travel.heading].every(Number.isFinite));
  if(phase<12)assert.equal(x,0);
  const bay=hub==='coach'?20:26;
  for(const sign of [-1,1])assert(Math.abs(x-sign*bay)>15||Math.abs(z-vehicleTrip(hub,0).z)>6);
 }
 console.log(hub,[...states]);
}
assert.equal(towPlane(479.999).state,'parked');
assert.equal(towPlane(480).state,'departing');
assert.equal(towPlane(1079.99).state,'orbit');
assert.equal(towPlane(1080).state,'returning');
assert.equal(towPlane(1090).state,'parked');
assert.equal(lightingAtMinute(1080),'evening');
const path=Array.from({length:14400},(_,i)=>towPlane(i/10));
for(let i=path.length-1;i>=0;i--){
 const p=path[i],minute=i/10;
 assert.deepEqual(towPlane(minute),p);
 assert([p.x,p.y,p.z,p.yaw,p.spread].every(Number.isFinite));
 if(p.state==='orbit')assert(p.y>level(5).elevation+7);
 if(i>0)assert(Math.hypot(path[i-1].x-p.x,path[i-1].z-p.z)<9);
 assert.equal([0,1,2].filter(n=>guardAt(minute,n).duty).length,1);
 for(let lane=0;lane<TRAFFIC_NODES.length;lane++){
  const car=vehicleAt(minute,0,lane);assert(clearsHotel(car.x,car.z));
 }
}
console.log('14,400 forward/reverse samples, 3 boards, safe roads, roof clearance and guards OK');

// The guest approaches the guard from the existing apron, then returns by the sidewalk.
import {Journey} from '../src/pages/hotel-tour/journey';
import {ArrivalHistory} from '../src/pages/hotel-tour/commerce/arrivalHistory';
import {createBook} from '../src/pages/hotel-tour/commerce/ledger';
import {estateAt} from '../src/pages/hotel-tour/estate';
const visitor=new Journey();
visitor.reset();visitor.interact('entry');
for(const dest of [[-14,23.35],[0,10.85]] as const){
 visitor.walk([dest[0],dest[1]]);
 for(let i=0;i<1700;i++)visitor.update(1/60);
 assert(Math.hypot(visitor.actor.at[0]-dest[0],visitor.actor.at[1]-dest[1])<.03);
}
visitor.dispose();
const history=new ArrivalHistory(),ledger=createBook('test',480,false);
ledger.arrivals={seed:5,serial:1,next:500,queue:[],turnovers:[],journal:[],guests:[
 {id:'G',name:'G',people:1,since:480,due:485,actor:'GM',line:'',phase:'enter'}
]};
history.record(ledger,new Map());
ledger.arrivals.guests![0].phase='consult';
ledger.now=485;
history.record(ledger,new Map());
for(let i=0;i<25;i++){
 assert.equal(history.at(ledger,479),undefined);
 assert.equal(history.at(ledger,482)?.arrivals?.guests?.[0].phase,'enter');
 assert.equal(history.at(ledger,485)?.arrivals?.guests?.[0].phase,'consult');
 assert.equal(ledger.arrivals.guests!.length,1);
}
const conflict=estateAt('visit',0).conflict;
for(const m of [conflict-1,conflict,conflict+12,conflict,conflict-1]){
 const estate=estateAt('visit',m);
 assert.equal(estate.weddings.filter(w=>w.status==='Tranh cãi').length,m===conflict?2:0);
}
ledger.now+=1440;history.record(ledger,new Map());
assert.equal(history.at(ledger,482),undefined);
console.log('Guard return route, wedding rewind and guest snapshot isolation OK');
