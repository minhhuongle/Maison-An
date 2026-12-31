import assert from 'node:assert/strict';
import {Journey} from '../src/pages/hotel-tour/journey';
import {bedding,cushions,canDial} from '../src/pages/hotel-tour/roomCalls';
import {admission,incidentAt,landScale,lotScale,ROAD_SPLINES,shopper,venues,villas} from '../src/pages/hotel-tour/civicPlan';
import {civicZ,precincts} from '../src/pages/hotel-tour/transit';
import {estateAt} from '../src/pages/hotel-tour/estate';
import {paidVisit} from './paid-journey';
import {paRooms} from '../src/pages/hotel-tour/pa01';

for(const id of ['703','704','705'])assert(paRooms.some(r=>r.roomId===id));
for(const room of paRooms){
 const w=new Journey();
 function wait(test:()=>boolean){
  for(let i=0;i<2400&&!test();i++)w.update(1/30);
  assert(test(),room.roomId+' / '+w.get().stage);
 }
 w.interact('entry');w.interact('doors');wait(()=>w.get().panel==='doorman');w.closePanel();
 wait(()=>w.get().stage==='lobby');w.interact('desk');wait(()=>w.get().panel==='reception');
 w.chooseScenario('walk-in');paidVisit(w,room.roomId);w.closePanel();
 w.interact('lift-call');wait(()=>w.get().lift.phase==='ready');
 w.interact(('lift-'+room.floor) as 'lift-2');wait(()=>w.get().stage==='corridor'&&!w.get().destination);
 w.dial();assert(!w.get().phone);
 w.interact('locker');wait(()=>w.get().stage==='suite'&&w.get().camera==='follow');
 assert(canDial(w.get()));assert(!canDial({...w.get(),management:true}));
 assert(!canDial({...w.get(),keycard:false}));assert(!canDial({...w.get(),suiteId:'999'}));
 w.dial();
 for(const linen of Object.keys(bedding) as (keyof typeof bedding)[]){
  w.dressBed({linen});assert.equal(w.get().linen,linen);
 }
 for(const cushion of cushions){w.dressBed({cushion});assert.equal(w.get().cushion,cushion)}
 w.orderSuite({kind:'meal',food:'Phở bò',drink:'Trà sen'});assert.equal(w.get().dispatch?.room,room.roomId);
 w.dial();w.orderSuite({kind:'clean'});assert.equal(w.get().dispatch?.kind,'meal');w.dial(false);
 for(const phase of [1,2,3,4])wait(()=>w.get().dispatch?.phase===phase);
 assert.equal(w.get().tray?.drink,'Trà sen');
 w.dial();w.orderSuite({kind:'clean'});wait(()=>w.get().dispatch?.phase===4);
 assert(!w.get().tray);
 w.dial();w.orderSuite({kind:'clean'});wait(()=>w.get().dispatch?.phase===2);
 w.timelineMinute=100;w.update(.1);assert(!w.get().dispatch);
 w.reset();assert(!w.get().linen&&!w.get().cushion&&!w.get().phone&&!w.get().tray);
}
console.log('1807: paid stays, room permissions, tray, cleaning, rewind and reset',paRooms.length);
for(const {x,z,w,s} of [...villas.map(v=>({...v,w:10,s:lotScale(v.x,v.z,10,12)})),
 ...venues.map(id=>({x:precincts[id],z:civicZ,w:19,s:landScale(id)}))]){
 assert(s>0&&s<=1);
 for(const [a,b,c,d] of ROAD_SPLINES){
  assert(Math.max(Math.min(a,c)-x,x-Math.max(a,c))-w*s/2>=4.19||Math.max(Math.min(b,d)-z,z-Math.max(b,d))-6*s>=4.19);
 }
}
const c=estateAt('AGS',251).conflict;
for(const id of ['hospital','police'] as const){
 for(const t of [1320,c]){
  const snapshot=incidentAt(id,t+16,c);
  assert.equal(snapshot.phase,'admission');
  assert.equal(incidentAt(id,t-1,c).phase,'standby');
  assert.deepEqual(incidentAt(id,t+16,c),snapshot);
  assert.equal(incidentAt(id,t+24,c).phase,'inside');
  assert.equal(incidentAt(id,t+31,c).phase,'standby');
 }
}
for(let i=0;i<14400;i++){
 const {x,z,heading}=shopper(i/10,i%3);
 assert([x,z,heading,...admission(i/14400)].every(Number.isFinite));
 assert(Math.abs(z-5.35)>.45||Math.abs(x)<1.4);
}
console.log('PASS roads, plots, shifts, wedding, 22h escort, timelines, shopper aisle');
