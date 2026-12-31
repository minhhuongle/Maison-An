import assert from 'node:assert/strict';
import {TRAFFIC_NODES,vehicleAt,vehicleSpacing,clearsHotel,terminals,hubs,transfer,MAX_ACTIVE_WORLD_AGENTS} from '../src/pages/hotel-tour/transit';
import {storyBuilding as hotel,level} from '../src/pages/hotel-tour/building';
import {Journey,spots} from '../src/pages/hotel-tour/journey';
import {guests,advanceVisits,type Conditions} from '../src/pages/hotel-tour/commerce/arrivals';
import {createBook} from '../src/pages/hotel-tour/commerce/ledger';
import {inventory} from '../src/pages/hotel-tour/roomLedger';
import {itinerary} from '../src/pages/hotel-tour/commerce/Excursion';
import {greenhouse,teaTables} from '../src/pages/hotel-tour/roofPlan';
import {PLAN_BOUNDS,terraceFront} from '../src/pages/hotel-tour/building';
import {publicBaths} from '../src/pages/hotel-tour/wetPlan';
import {skySpa} from '../src/pages/hotel-tour/landmarks/skySpa';
let closest=Infinity;
for(let i=0;i<2000;i++){
 for(const [lane,r] of TRAFFIC_NODES.entries()){
  const fleet=Array.from({length:20},(_,index)=>vehicleAt(i/100,index,lane));
  for(const [j,p] of fleet.entries()){
   assert(clearsHotel(p.x,p.z));
   assert(Math.min(Math.abs(Math.abs(p.x)-r.x),Math.abs(p.z-r.front),Math.abs(p.z-r.back))<1);
   const q=fleet[(j+1)%fleet.length];
   closest=Math.min(closest,Math.hypot(p.x-q.x,p.z-q.z));
   if(p.stopped){
     const previous=vehicleAt((i-1)/100,j,lane);
     if(previous.stopped)assert.deepEqual(previous,p);
     else assert(Math.hypot(previous.x-p.x,previous.z-p.z)<.1,'smooth stop');
   }
  }
 }
}
assert(closest>vehicleSpacing);
for(const hub of hubs)for(const returning of [false,true]){
 const trip=transfer('1','G',1,hub,4569,returning);
 for(const at of [trip.board,trip.end]){
  const {x,z}=vehicleAt(at,trip.car),stop=terminals[hub];
  assert(Math.hypot(x-(returning===(at===trip.end)?stop.x:0),z-(returning===(at===trip.end)?stop.z:33.2))<.02);
 }
}
console.log('80,000 fleet positions, traffic lights, terminal connections OK. Min. spacing in lane',closest);
const base=20500*1440;
const c:Conditions={stock:inventory(base),busy:[],blocked:false,lift:false,linen:true,tea:true,transit:true};
const b=createBook('transit',base+510);
b.arrivals={serial:0,next:b.now,seed:7,queue:[],turnovers:[],journal:[]};
const origins=new Map<string,string>(),returns=new Set<string>(),closed=new Set<string>(),weddings=new Set<string>(),roof=new Set<string>();
let peak=0;
for(let minute=510;minute<=1440*3;minute++){
 advanceVisits(b,base+minute,()=>{},c);
 const d=b.arrivals!,list=guests(d),t=d.transfers??[];
 const count=list.length+t.length+9;peak=Math.max(peak,count);
 assert(count<=MAX_ACTIVE_WORLD_AGENTS);
 const occupied=new Set<number>();
 for(const v of list){
  if(!v.hub)continue;
  assert.equal(origins.get(v.id),v.hub);
  if(v.phase==='exit'&&b.folios.some(f=>f.id===v.folio&&f.state==='closed'))closed.add(v.id);
  if(v.phase==='stay'&&v.excursion){
   assert(!occupied.has(v.excursion.slot));occupied.add(v.excursion.slot);
   if(!roof.has(v.id)&&!weddings.has(v.id)){
    (v.excursion.wedding?weddings:roof).add(v.id);
    for(const winter of [false,true]){
     const {path}=itinerary(v,winter);
     assert.equal(path.some(f=>f.action?.state==='SWIM'),!winter&&!v.excursion.wedding);
     assert.equal(path.some(f=>f.action?.state==='DRINK'),!v.excursion.wedding);
     assert.deepEqual(path[0].point,path.at(-1)!.point);
    }
   }
  }
 }
 for(const trip of t){
  if(!trip.returning)origins.set(trip.id,trip.hub);
  else if(closed.has(trip.id)){
   assert.equal(origins.get(trip.id),trip.hub);
   returns.add(trip.hub);
  }
 }
}
console.log({peak,scheduled:origins.size,returns,closed:closed.size,roof:roof.size,weddings:weddings.size});
assert(returns.size===3&&roof.size&&weddings.size);
assert.equal(b.arrivals!.transfers!.length,0);
const w=new Journey(),r=hotel.rooftop;
assert.equal(r.chairs.length,8);assert.equal(r.pool[2],20.2);
assert.equal(r.pool[3],2.93*3);
assert(Math.abs(r.pool[1]-r.pool[3]/2-2.705)<1e-6);
assert(Math.abs(r.ladder[1]-r.pool[1])<r.pool[3]/2);

const [gx,gz,gw,gd]=greenhouse;
assert(Math.abs(gw*gd-3*7.24*3.46)<1e-8);
assert(gx-gw/2>PLAN_BOUNDS.west && gx+gw/2<hotel.lift.x-hotel.lift.w/2);
assert(gz-gd/2>PLAN_BOUNDS.back && gz+gd/2<r.pool[1]-r.pool[3]/2-2);
assert(terraceFront-r.pool[1]-r.pool[3]/2>1);
assert(r.parasolZ+r.parasolSpan/2<r.pool[1]-r.pool[3]/2-.5);
for(const [x,z] of teaTables)assert(Math.abs(x-gx)<gw/2-1.22&&Math.abs(z-gz)<gd/2-1.22);
for(const a of publicBaths.filter(a=>a.floor===5))assert(a.x-a.w/2>gx+gw/2);
for(const part of [...skySpa(true).parts.values()].flat()){
 const [x,,z]=part.at,[w,,d]=part.size;
 assert(!['#F43F5E','#06B6D4'].includes(part.color));
 assert(x-4-w/2>gx+gw/2 || z-15+d/2<gz-gd/2,'spa / greenhouse overlap');
}
console.log('RF: single basin, rear glasshouse area, tables and service clearance OK');
function roofTest(){
 w.reset();Object.assign(w.get(),{floor:5,stage:'roof',checkedIn:true,camera:'follow'});
 w.actor.at=[...hotel.lift.hall];w.actor.y=level(5).elevation;
}
function until(name:string,test:()=>boolean){
 for(let i=0;i<1500&&!test();i++)w.update(1/30);
 assert(test(),name+' '+JSON.stringify(w.actor.at));
}
roofTest();
assert(!w.canWalk(gx-gw/2,gz)&&!w.canWalk(gx+gw/2,gz)&&!w.canWalk(gx,gz-gd/2));
assert(w.canWalk(...r.tea.entrance)&&w.canWalk(gx,gz)&&w.canWalk(...r.tea.hostApproach));
w.interact('tea-host');until('tea host',()=>w.get().panel==='tea-host');
w.closePanel();w.sitForTea();until('sit for tea',()=>!!w.get().teaSeated);
for(const id of ['ladder',...r.seatIds]){
 w.season='Hạ';roofTest();w.interact(id as 'ladder');
 until('reach '+id,()=>id==='ladder'?w.get().water:w.get().interaction===id);
 w.season='Đông';for(let i=0;i<100;i++)w.update(.05);
 assert(!w.get().water&&!w.get().interaction&&w.get().outfit==='casual');
 assert(w.canWalk(...w.actor.at)&&!w.canWalk(r.pool[0],r.pool[1]));
 assert(!spots(w.get()).some(s=>s.id==='ladder'||r.seatIds.includes(s.id)));
 assert(!w.serviceCapacity('pool','14:00'));
 w.season='Xuân';assert(spots(w.get()).some(s=>s.id==='ladder'));
}
console.log('Pool and eight loungers, winter evacuation and spring reopening OK');
