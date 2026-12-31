import {paidVisit} from './paid-journey';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {Workspace} from '../src/pages/hotel-tour/management/simulation/workspace';
import {employee,plans,workforce} from '../src/pages/hotel-tour/management/simulation/officeWork';
import {registry} from '../src/pages/hotel-tour/management/simulation/registry';
import {lunchPosition,offices,paRooms} from '../src/pages/hotel-tour/pa01';
import {Journey,spots} from '../src/pages/hotel-tour/journey';
import {groupReview,submitGroup,signGroup} from '../src/pages/hotel-tour/management/simulation/groupRequest';
import {posts} from '../src/pages/hotel-tour/management/simulation/servicePosts';
import {staffDestinations} from '../src/pages/hotel-tour/executiveLayout';
import {contained,level,physicalFloor,type Floor} from '../src/pages/hotel-tour/building';
import {acceptNight,cabinLeg,place} from '../src/pages/hotel-tour/management/simulation/officeWork';

function storage(){
 const map=new Map<string,string>();
 return {getItem:(key:string)=>map.get(key)??null,setItem:(key:string,v:string)=>map.set(key,v)} as Storage;
}
const start=(at=535,mem?:Storage)=>{
 const b=new Workspace(mem);
 b.setProfile('Bối','Chị',at);
 return b;
};
const work=(b:Workspace)=>b.data.shift.work!;
const mem=storage();
let b=start(535,mem);
const go=(m:number)=>b.tick((m-b.data.minute%1440+1440)%1440);
assert.equal(registry.length,72);
assert.equal(new Set(registry.map(r=>r.block)).size,12);
assert.equal(workforce.length,45);
assert.equal(new Set(workforce.map(p=>p.id)).size,45);
assert.equal(new Set(workforce.map(p=>p.name)).size,45);
assert.equal(paRooms.length,24);
const area=offices.map(o=>{
 assert.equal(workforce.filter(p=>p.room===o.index).length,5);
 assert.equal(new Set(o.stations.map(a=>String(a.seat))).size,5);
 const old=o.floor===1?3.8*3.45:6*3.42,usable=(o.w-.12)*(o.d-.14);
 assert.ok(usable/old>=3);
 return {name:o.name,old,usable,ratio:usable/old,stations:o.stations};
});
const observer=new Journey();
assert.equal(observer.observe({floor:0 as Floor}),false);
observer.startManagement();
const origin=JSON.stringify(observer.actor);
for(let i=0;i<10;i++){
 for(const floor of staffDestinations)assert.ok(observer.observe({floor}));
 assert.ok(observer.observe());
}
assert.equal(JSON.stringify(observer.actor),origin);
go(539);assert.equal(work(b).tasks.length,0);
go(540);b.saveBusiness();assert.equal(work(b).tasks.length,36);
go(558);
const assigned=work(b).tasks;
assert.ok(assigned.every(t=>t.history.filter(e=>e.step==='accept').length===1));
assert.equal(assigned.filter(t=>t.status==='consult').length,0);
go(600);
assert.ok(work(b).trips.every(t=>t.finished&&t.arrived&&t.finished>=t.arrived));
go(719);go(720);
const lunch=work(b).tasks.map(t=>t.progress);
const meal=offices.flatMap(o=>o.stations.map(st=>{
 const route=(at:number)=>lunchPosition(o.index,st.slot,at);
 for(let tick=0;tick<=900;tick++){
   const at=720+tick/10,point=route(at);
   assert.ok(contained(point.x,point.z,o.rect,-.21));
   for(const other of o.stations){
     assert.ok(!contained(point.x,point.z,other.desk,.21),o.name+' desk '+st.slot+' at '+at);
     if(other===st)continue;
     const target=lunchPosition(o.index,other.slot,at);
     assert.ok(Math.hypot(point.x-target.x,point.z-target.z)>.55,o.name+' crowd '+st.slot+' at '+at);
   }
 }
 assert.deepEqual(route(720),route(810));
 assert.ok(route(730).resting);
 return {room:o.index,slot:st.slot,route:st.lunch,positions:[720,721,724,730,805,809,810].map(route)};
}));
const midday=start();
midday.tick(200);
midday.invite(['A19','A16']);
assert.ok(!midday.live);
assert.equal(midday.data.invitations.all?.when,'13:30');
assert.ok(work(midday).posts?.some(e=>e.actor==='A33'&&e.status==='returned'));
go(809);assert.deepEqual(work(b).tasks.map(t=>t.progress),lunch);
go(810);assert.deepEqual(work(b).tasks.map(t=>t.progress),lunch);
go(811);assert.ok(work(b).tasks.some((t,i)=>t.progress>lunch[i]));
go(1005);assert.equal(work(b).tasks.filter(t=>t.submitted).length,36);
go(1019);assert.equal(work(b).days.length,0);
go(1020);go(1021);b.saveBusiness();assert.equal(work(b).days.length,1);
const first=work(b).days[0],fingerprint=JSON.stringify(first);
const open=first.rows.filter(t=>t.unit==='marketing'&&!t.delivered);
assert.equal(open.length,2);
b=new Workspace(mem);assert.equal(JSON.stringify(work(b).days[0]),fingerprint);
go(1439);go(0);go(540);
for(const t of open){
 const copies=work(b).tasks.filter(q=>q.id===t.id);
 assert.equal(copies.length,1);
 assert.equal(copies[0].progress,t.progress+1);
 assert.equal(copies[0].history.filter(e=>e.step==='resume').length,1);
}
go(1020);
assert.equal(work(b).days[1].opening,first.pending);
assert.ok(open.every(t=>work(b).tasks.find(q=>q.id===t.id)?.delivered));
go(0);go(1020);
assert.equal(work(b).days.length,3);
assert.equal(JSON.stringify(work(b).days[0]),fingerprint);
const stuck=work(b).tasks.find(t=>t.unit==='sales'&&t.slot===1)!;
assert.equal(stuck.history.filter(e=>e.step==='resume').length,2);
go(0);go(1020);
assert.equal(work(b).days.length,4);
const events=work(b).tasks.reduce((n,t)=>n+t.history.length,0);
assert.ok(events>700);
b=new Workspace(mem);
assert.equal(work(b).tasks.reduce((n,t)=>n+t.history.length,0),events);
assert.equal(work(b).tasks.filter(t=>t.id===stuck.id).length,1);
const second=new Workspace(mem);b.tick(1);second.tick(1);assert.ok(second.blocked);
const slow=start(),busy=work(slow);busy.busyUntil=slow.data.minute+70;
slow.tick(60);assert.ok(!busy.trips[0].finished&&busy.trips[0].waiting>10);
assert.ok(!slow.data.shift.journal.some(e=>e.action==='done'&&e.caseId.endsWith('-am')));
slow.tick(60);assert.ok(busy.trips[0].finished);
// Take the real GM lift, then keep the doors open while the cart reaches it.
const shared=start(),world=new Journey();
world.startManagement();world.work=work(shared);
shared.liftInUse=()=>world.liftInUse();
function until(done:()=>boolean){
 for(let i=0;i<30*60&&!done();i++)world.update(1/30);
 assert.ok(done());
}
world.approachTarget('doors');until(()=>!world.get().destination);
world.interact('doors');until(()=>world.get().stage==='lobby'&&!world.get().destination);
assert.ok(world.planTrip(6,'mg-entry'));until(()=>!world.get().destination);
world.interact('staff-reader');until(()=>world.get().stage==='cabin');
assert.ok(world.liftInUse());
shared.tick(55);
const cart=world.work.trips[0];
assert.ok(cart.waiting>10&&!cart.boardingAt&&!cart.arrived);
assert.ok(!world.observe({floor:1}));
assert.ok(world.chooseStaffFloor(2));
until(()=>world.get().staffPhase==='IDLE'&&world.get().floor===6);
const trace=[];
for(let i=0;i<32;i++){
 shared.tick(1);
 const leg=cabinLeg(cart),before=JSON.stringify(cart);
 assert.ok(world.observe({floor:1,person:cart.actor}));
 assert.ok(world.observe({floor:5}));
 assert.ok(world.observe({floor:1,job:cart.id}));
 for(let f=0;f<60;f++)world.update(1/30);
 assert.equal(JSON.stringify(cart),before);
 const pos=place(cart);
 trace.push({at:shared.data.minute,leg,pos,y:world.staffCabin.y,waiting:cart.waiting,finished:cart.finished});
 if(leg){
   const height=level(leg.from).elevation*(1-leg.ratio)+level(leg.to).elevation*leg.ratio;
   assert.ok(Math.abs(world.staffCabin.y-height)<.001);
 }
 if(!cart.arrived)assert.ok(!shared.data.shift.journal.some(e=>e.caseId===cart.caseId&&e.action==='handoff'));
}
assert.ok(trace.some(x=>x.leg&&!x.leg.doors&&x.y>level(1).elevation&&x.y<level(3).elevation));
assert.ok(cart.boardingAt!<cart.clearedAt!&&cart.clearedAt!<cart.arrived!&&cart.arrived!<cart.finished!);
assert.equal(shared.data.shift.journal.filter(e=>e.caseId===cart.caseId&&e.action==='handoff').length,1);
const blocked=start();work(blocked).blockedRoute=true;blocked.tick(340);
assert.ok(!blocked.data.shift.stays[0].verified);
const tools=start();work(tools).materials=false;tools.tick(340);assert.ok(!tools.data.shift.stays[0].verified);
assert.ok(!work(tools).trips.some(t=>t.id.endsWith('repair')));
const miss=start();work(miss).absent=posts.map(p=>p.id);miss.tick(320);
assert.equal(work(miss).posts?.length,posts.length);
assert.ok(work(miss).posts?.every(t=>t.status==='waiting'));
const party=start(),stock=party.data.pa01,ops=party.data.business,inquiry=work(party);
party.tick(485);assert.ok(groupReview(ops,stock,inquiry).some(t=>t.state==='missing'));
party.tick(1100);
assert.ok(!submitGroup(ops,stock,inquiry,'A18',12,0));
assert.ok(submitGroup(ops,stock,inquiry,'A02',120,0));
assert.ok(!signGroup(ops,stock,inquiry,'A02',1));
assert.ok(submitGroup(ops,stock,inquiry,'A02',2,1));
assert.ok(!signGroup(ops,stock,inquiry,'A02',1));
assert.ok(!signGroup(ops,stock,inquiry,'A16',2));
inquiry.blockedRoute=true;
assert.ok(!signGroup(ops,stock,inquiry,'A02',2));
inquiry.blockedRoute=false;
assert.ok(signGroup(ops,stock,inquiry,'A02',2));
assert.ok(!signGroup(ops,stock,inquiry,'A02',2));
party.tick(32);
assert.ok(inquiry.tasks.find(t=>t.unit==='sales'&&t.slot===1)?.delivered);
const absent=start();work(absent).absent=workforce.filter(p=>p.slot===0).map(p=>p.id);absent.tick(35);
assert.ok(work(absent).tasks.filter(t=>t.slot===0).every(t=>t.progress===0&&t.reason));
const noon=start(710);noon.tick(10);assert.equal(work(noon).tasks.length,36);
const comparisons=[];
for(const rate of [1,2,3,485]){
 const session=start();session.data.business.paused=true;
 session.tick(60);assert.equal(session.data.minute%1440,535);session.data.business.paused=false;
 for(let i=0;i<485;i+=rate)session.tick(Math.min(rate,485-i));
 const w=work(session);
 comparisons.push(w.days[0].rows.map(t=>[t.id,t.progress,t.status,t.delivered,t.rev]));
}
for(const rows of comparisons)assert.deepEqual(rows,comparisons[0]);
// Two independent stores with byte-identical initial conditions. Use the same
// clock inputs with and without the observer, including a reload during work.
const saved=storage(),sessionKey='maisonan.simulation.free.v3';
start(535,saved);
const seed=saved.getItem(sessionKey)!;
assert.ok(seed);
const guest=new Journey();
function guestWait(done:()=>boolean){
 for(let i=0;i<1800&&!done();i++)guest.update(1/30);
 assert.ok(done());
}
const floorsFor=(pass:boolean)=>{
 guest.reset();guest.interact('entry');guest.interact('doors');
 guestWait(()=>guest.get().panel==='doorman');guest.closePanel();guestWait(()=>guest.get().stage==='lobby');
 guest.interact('staff-reader');assert.ok(guest.get().staffDenied);
 guest.dismissStaffMessage();assert.equal(guest.observe({floor:0 as Floor}),false);
 guest.interact('desk');guestWait(()=>guest.get().panel==='reception');
 guest.chooseScenario(pass?'day':'walk-in');
 if(pass)assert.equal(guest.issueDayPass('tea',2,'14:00'),false);
 else assert.equal(guest.confirmRoom('404'),false);
 paidVisit(guest,pass?'':'404');
 guest.closePanel();guest.interact('lift-call');
 guestWait(()=>guest.get().stage==='cabin'&&guest.get().lift.phase==='ready');
 const floors=spots(guest.get()).map(s=>s.id).filter(id=>/^lift-\d+$/.test(id))
   .map(id=>physicalFloor[Number(id.slice(5)) as Floor]);
 assert.equal(guest.chooseStaffFloor(2),false);
 guest.interact('lift-6' as 'lift-2');
 if(pass)guest.interact('lift-3');
 assert.equal(guest.get().lift.phase,'ready');
 assert.deepEqual(floors,pass?['1','RF']:['1','3','4','5','RF']);
 return floors;
};
const guestAccess={room:floorsFor(false),day:floorsFor(true)};
// A separate shift: one overnight sign-off and one person on leave.
const alternate=storage();
alternate.setItem(sessionKey,seed);
let late=new Workspace(alternate);
late.tick(1020-535);
const snap=JSON.stringify(work(late).days[0]);
const pending=work(late).tasks.filter(j=>j.unit==='marketing'&&j.status==='waiting');
assert.equal(pending.length,2);
const [nightJob,leaveJob]=pending;
const note='Hai mẫu đã đối chiếu với thực đơn bếp vừa chốt.';
assert.equal(acceptNight(work(late),nightJob.id,nightJob.rev,'A02',note),false);
late.tick(120);
const revision=nightJob.rev;
assert.equal(acceptNight(work(late),nightJob.id,revision,'A19',note),false);
assert.equal(acceptNight(work(late),nightJob.id,revision-1,'A02',note),false);
assert.equal(acceptNight(work(late),nightJob.id,revision,'A02',''),false);
assert.ok(acceptNight(work(late),nightJob.id,revision,'A02',note));
assert.equal(acceptNight(work(late),nightJob.id,revision,'A02',note),false);
work(late).absent=[leaveJob.assignee];
late.persist();
late=new Workspace(alternate);
late.tick(299);assert.equal(late.data.minute%1440,1439);
late.tick(1);assert.equal(late.data.minute%1440,0);
late.tick(540);assert.equal(late.data.minute%1440,540);
const remaining=work(late).tasks.find(j=>j.id===leaveJob.id)!;
assert.equal(remaining.progress,leaveJob.progress);
assert.equal(remaining.due,leaveJob.due);
assert.equal(work(late).tasks.filter(j=>j.id===nightJob.id).length,1);
assert.ok(!work(late).tasks.find(j=>j.id===nightJob.id)!.history.some(e=>e.step==='resume'));
late.tick(480);
assert.equal(work(late).days[1].opening,2);
assert.notEqual(remaining.assignee,leaveJob.assignee);
assert.equal(remaining.history.filter(e=>e.step==='receive').length,1);
assert.equal(remaining.progress,leaveJob.progress+20);
assert.ok(remaining.delivered);
assert.equal(JSON.stringify(work(late).days[0]),snap);
const overnight={nightJob,remaining,days:work(late).days.map(({rows,...totals})=>({...totals,
  marketing:rows.filter(j=>j.unit==='marketing').map(j=>({id:j.id,rev:j.rev,age:totals.day-j.day,status:j.status,assignee:j.assignee}))}))};
function replay(watch:boolean){
 const store=storage(),gm=new Journey();
 store.setItem(sessionKey,seed);
 gm.startManagement();
 let w=new Workspace(store),frames=0,transitions=0,network=0;
 const bind=()=>{
   gm.work=work(w);
   w.liftInUse=()=>gm.liftInUse();
   if(watch)assert.ok(gm.observe(gm.localView()));
 };
 const fetch=globalThis.fetch;
 const samples=[];
 try{
  globalThis.fetch=()=>{network++;throw Error('Unexpected remote invocation');};
  bind();
  for(const [end,speed] of [[555,1],[600,2],[720,3],[810,2],[1005,3],[1020,1]]){
   while(w.data.minute%1440<end){
    w.tick(Math.min(speed,end-w.data.minute%1440));
    if(watch){
      assert.ok(gm.observe({floor:staffDestinations[transitions%6]}));
      transitions++;
    }
    gm.update(.1);frames++;
   }
   if(end===555){
    w.data.business.paused=true;w.saveBusiness();
    const at=w.data.minute;
    w.tick(17);assert.equal(w.data.minute,at);
    w.data.business.paused=false;w.saveBusiness();
   }
   if(end===600){
    const session=w.data.id;
    w=new Workspace(store);assert.equal(w.data.id,session);
    bind();
   }
   const a=work(w);
   assert.equal(new Set(a.tasks.map(j=>j.id)).size,a.tasks.length);
   samples.push({end,speed,work:JSON.stringify(a),journal:JSON.stringify(w.data.shift.journal),
    stock:JSON.stringify(w.data.pa01),finance:JSON.stringify(w.data.business.ops),
    jobs:a.tasks.length,closed:a.tasks.filter(j=>j.delivered).length,events:w.data.shift.journal.length});
  }
  assert.equal(network,0);
  return {frames,transitions,network,samples};
 }finally{globalThis.fetch=fetch;}
}
const plain=replay(false),watched=replay(true);
plain.samples.forEach((a,i)=>{
 for(const field of ['work','journal','stock','finance'] as const)
  assert.ok(a[field]===watched.samples[i][field],field+' differs at '+a.end);
});
const compare=[plain,watched].map(({samples,...meta})=>({...meta,
  samples:samples.map(({end,speed,jobs,closed,events})=>({end,speed,jobs,closed,events}))}));
const output={area,plans,workforce,events,posts:inquiry.posts,missing:work(miss).posts,editions:inquiry.editions,clockRates:[1,2,3,485],busy:busy.trips[0],reports:work(b).days.map(({rows,...d})=>d),
 roles:registry.map(a=>({id:a.id,title:a.title,team:a.department[0],action:a.action[0],npc:a.npc,model:a.model,
 inputs:a.inputs,tool:a.tool,recipient:a.recipient,permissions:a.permissions,workers:workforce.filter(p=>p.role===a.id).map(p=>p.id)}))};
const dest='../docs/maison-an-v8.1/evidence';
mkdirSync(dest,{recursive:true});
writeFileSync(dest+'/lunch.json',JSON.stringify({meal,invitation:midday.data.invitations.all},null,2));
writeFileSync(dest+'/night.json',JSON.stringify(overnight,null,2));
writeFileSync(dest+'/guest-access.json',JSON.stringify(guestAccess,null,2));
writeFileSync(dest+'/compare-camera.json',JSON.stringify({pausedAt:555,reloadedAt:600,matched:['work','journal','stock','finance'],compare},null,2));
writeFileSync(dest+'/lift-transfer.json',JSON.stringify({cart,trace},null,2));
writeFileSync(dest+'/work-tests.json',JSON.stringify(output,null,2));
console.log('9 offices, 45 people, 36 assignments, 4 reports, 4 speeds, 2 tabs, 10 observer loops, route waits, missing staff and equipment.',events);
