import assert from 'node:assert/strict';
import {Journey} from '../src/pages/hotel-tour/journey';
import {createBook} from '../src/pages/hotel-tour/commerce/ledger';
import {directorPose} from '../src/pages/hotel-tour/management/directorPose';
import {Workspace} from '../src/pages/hotel-tour/management/simulation/workspace';
import {ledger} from '../src/pages/hotel-tour/management/simulation/businessEngine';
import {decide,nextMilestone,patrol,surveyBase} from '../src/pages/hotel-tour/management/simulation/expansion';

import {boundary,fits,layout,signs,site} from '../src/pages/hotel-tour/management/simulation/cadastre';

for(let seed=0;seed<128;seed++){
 for(let day=0;day<30;day++){
  const plots=layout(seed,day);
  assert.deepEqual(plots,layout(seed,day));
  assert.equal(new Set(plots.map(p=>p.district)).size,4);
  const next=layout(seed,day+1,[plots[0]]);
  assert.equal(new Set(next.map(p=>p.district)).size,4);
  for(const p of plots){
   assert.ok(Math.hypot(p.x,p.z)>40&&Math.hypot(p.x-site.x,p.z-site.z)>24);
   for(const other of plots)if(p!==other)assert.ok(Math.hypot(p.x-other.x,p.z-other.z)>50);
  }
  assert.deepEqual(next[0],plots[0]);
  for(const [i,p] of plots.entries()){
   assert.ok(p.w>[7,8,10,6][i]&&p.d>8);
   assert.ok(fits(p,plots.filter(o=>o!==p)));
   const pts=boundary(p);
   assert.equal(pts.length,6);
   assert.deepEqual(pts[0],[-site.gate/2,p.d/2]);
   assert.deepEqual(pts.at(-1),[site.gate/2,p.d/2]);
   const length=pts.slice(1).reduce((sum,[x,z],j)=>sum+Math.hypot(x-pts[j][0],z-pts[j][1]),0);
   assert.equal(length+site.gate,2*(p.w+p.d));
  }
 }
}
assert.notDeepEqual(layout(1,0).map(p=>[p.x,p.z]),layout(1,1).map(p=>[p.x,p.z]));
assert.notDeepEqual(layout(1,0),layout(2,0));
assert.ok(!fits({...layout()[0],x:site.x,z:site.z},[]));
assert.ok(!fits({...layout()[1],d:22,z:site.z+site.road},[]));
console.log('PASS · 3840 seeded layouts, 15360 lots, clearance and single gates');
const board=new Workspace();
board.setProfile('Giám đốc','Giám đốc',480);
const world=new Journey(),office=world.expansion,s=board.data,initial=ledger(s.business).available;
const book=createBook(s.id,s.minute);
book.rooms['405']='dirty';
board.operations={next:nextMilestone,sync:state=>office.sync(state,book)};
office.sync(s,book);
const day0=s.minute-480;
function go(day:number,t:number){
 const mark=day0+1440*day+t;
 board.tick(mark-s.minute);
 assert.equal(s.minute,mark);
 assert.equal(office.current.day,day);
 console.log({day,t,actions:office.current.log.at(-1),available:office.available});
 return office.current;
}
const original=office.plots;
console.table(original.map(({id,x,z,w,d,district})=>({id,x,z,w,d,district})));
function check(expected:string[]){
 const state=office.plots.map(p=>office.status(p.id));
 assert.deepEqual(state,expected);
 console.log('Signs',state.map(k=>signs[k]).join(' | '));
}
check(['vacant','vacant','vacant','vacant']);
for(const d of [0,1]){
 go(d,510);
 if(d){
  assert.deepEqual(original[0],office.plots[0]);
  assert.notDeepEqual(original.slice(1),office.plots.slice(1));
 }
 for(const {plot,start,end} of office.shifts){
  let inside=false,entries=0;
  for(let t=start;t<end;t+=.125){
   const {x,z,angle}=patrol(t,office);
   assert.ok(Number.isFinite(x+z+angle));
   const localZ=z-plot.z;
   if(Math.abs(localZ-plot.d/2)<.25&&Math.abs(x-plot.x)<=plot.w/2)assert.ok(Math.abs(x-plot.x)<site.gate/2);
   if(Math.abs(localZ)<plot.d/2&&Math.abs(x-plot.x)<plot.w/2){
    if(!inside)entries++;
    assert.ok(Math.abs(x-plot.x)<plot.w/2&&localZ>-plot.d/2);
   }
   inside=Math.abs(localZ)<plot.d/2&&Math.abs(x-plot.x)<plot.w/2;
  }
  assert.equal(entries,1);assert.ok(!inside);
 }
 const survey=patrol(d?650:555,office);
 assert.ok(Number.isFinite(survey.x+survey.z));
 assert.notEqual(survey.x,surveyBase.x);
 assert.equal(patrol(720,office).x,surveyBase.x);
 if(d)book.rooms['406']='repair';
 const meeting=go(d,540);
 assert.equal(directorPose(540).meeting,true);
 assert.ok(meeting.agenda);
 if(d){
  assert.ok(meeting.carried?.some(i=>i.id==='room405'));
  assert.ok(meeting.agenda.some(i=>i.id==='room406'));
 }
 assert.equal(directorPose(629.99).meeting,true);
 assert.equal(directorPose(630).walking,true);
 assert.equal(directorPose(635).z,-15.42);
 for(let minute=535;minute<=635;minute+=.25){
  const p=directorPose(minute);
  assert.ok(Number.isFinite(p.x+p.z+p.angle));
 }
 const finance=go(d,630);
 if(!d)check(['sale','vacant','vacant','vacant']);
 assert.ok(finance.minutes&&finance.finance&&Number.isFinite(finance.finance.margin));
 // Simulate the deferred folio commit delivered after a timeline seek.
 const settled=createBook(s.id,s.minute);
 settled.rooms=book.rooms;
 for(const [index,dept] of (['room','other','pool'] as const).entries()){
  settled.rows.push({id:dept,seq:index,op:dept,at:s.minute,day:Math.floor(s.minute/1440),shift:'am',
   folio:'TEST',stay:'TEST',room:'405',kind:index?'sale':'night',label:dept,amount:100000*(index+1),
   dept,by:'test',status:'ok',item:dept==='other'?'dinner':undefined});
 }
 office.settle(settled);
 assert.deepEqual([finance.finance.room,finance.finance.dining,finance.finance.rf],[100000,200000,300000]);
 go(d,690);go(d,720);go(d,810);
 const measured=go(d,930);
 check([d?'owned':'review','review','review','review']);
 for(const s of measured.surveys){
  const p=office.plots.find(p=>p.id===s.id)!;
  assert.equal(s.area,p.w*p.d);
  assert.deepEqual(s.boundary,[p.x-p.w/2,p.z-p.d/2,p.x+p.w/2,p.z+p.d/2]);
 }
 assert.equal(measured.surveys.length,d?3:4);
 assert.equal(measured.reports.length,0);
 const assessed=go(d,1005);
 assert.equal(assessed.reports.length,measured.surveys.length);
 assert.ok(assessed.reports.every(r=>r.area>0&&Number.isFinite(r.value+r.safety+r.roi)));
 assert.ok(go(d,1020).plan?.length);
 assert.equal(go(d,1109).decisions.length,0);
 const day=go(d,1110);
 check(['owned','hold','sale','hold']);
 console.log(day.decisions);
 if(!d){
  const a=day.reports.find(r=>r.id==='A')!;
  assert.equal(decide(a,a.ask).cost,a.ask);
  assert.equal(decide(a,a.ask-1).reason,'Thiếu ngân sách');
  assert.equal(day.decisions.find(r=>r.id==='A')?.cost,a.ask);
  assert.equal(day.decisions.find(r=>r.id==='B')?.reason,'Chưa đạt thẩm định');
  assert.equal(day.decisions.find(r=>r.id==='C')?.reason,'Thiếu ngân sách');
  assert.equal(day.decisions.find(r=>r.id==='D')?.reason,'Thiếu ngân sách · Chưa đạt thẩm định');
 }
 assert.equal(office.contracts.size,1);
 assert.equal(office.available,initial-34000000);
 office.sync(s,book);assert.equal(day.decisions.length,d?3:4);
 assert.ok(go(d,1439).closing?.some(i=>i.id==='room405'));
}
world.rewindOperations();
check(['vacant','vacant','vacant','vacant']);
assert.deepEqual(office.plots,layout());
assert.equal(office.invested,0);assert.equal(office.current.log.length,0);
assert.equal(ledger(s.business).available,initial);
assert.equal(office.previous,undefined);
for(const rate of [1,2,3]){
 let n=0;world.advanceBusiness=minutes=>{n+=minutes};world.visitRate=rate;
 for(let j=0;j<120;j++)world.update(1/30);
 assert.equal(n,rate*2);
 world.rewindOperations();
}
// A single fast-forward over both shifts must settle every cut in order.
const fast=new Workspace();
fast.setProfile('Giám đốc','Giám đốc',480);
fast.operations={next:nextMilestone,sync:state=>office.sync(state)};
office.sync(fast.data);
fast.tick(1440+1110-480);
assert.equal(office.current.day,1);
assert.equal(office.current.reports.length,3);
assert.equal(office.contracts.size,1);
assert.equal(office.available,initial-34000000);
world.view('land',undefined,'cut');
assert.equal(world.get().section,'cut');
world.dispose();
assert.notEqual(world.get().camera,'land');
assert.equal(world.get().section,undefined);
assert.deepEqual(office.plots,layout());
assert.equal(office.current.log.length,0);
assert.equal(office.contracts.size,0);
assert.equal(ledger(fast.data.business).available,initial);
assert.equal(world.advanceBusiness,undefined);
console.log('PASS · two days, acquisition controls, handover, 1x/2x/3x and rewind');
