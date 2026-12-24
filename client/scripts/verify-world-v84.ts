import assert from 'node:assert/strict';
import {Workspace} from '../src/pages/hotel-tour/management/simulation/workspace';
import {Journey} from '../src/pages/hotel-tour/journey';
import {offices} from '../src/pages/hotel-tour/pa01';
import {contained} from '../src/pages/hotel-tour/building';
import {stepToward,reconcile} from '../src/pages/hotel-tour/management/simulation/handover';
import {workforce} from '../src/pages/hotel-tour/management/simulation/officeWork';
import type {Book} from '../src/pages/hotel-tour/commerce/ledger';
const map=new Map<string,string>();
const store={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)} as Storage;
let b=new Workspace(store);
b.setProfile('Kiểm thử','Chị',540);
const office=()=>b.data.shift.work!;
const job=()=>office().tasks.find(q=>q.unit==='marketing'&&q.slot===1)!;
const by=()=>job().exchange!;
const moveTo=(phase:string)=>{
 for(let n=0;n<160&&by()?.phase!==phase;n++)b.tick(1);
 assert.equal(by().phase,phase,job().reason);
};
const o=offices[7];
const world=new Journey();
world.startManagement();
for(const room of offices.slice(0,8)){
 world.actor.at=room.approach;world.actor.look=room.side===1?Math.PI:0;
 assert.equal(world.localView().room,room.index);
}
const f=world.actor.at;
for(let i=0;i<10;i++){
 assert.ok(world.observe(world.localView()));
 world.walk([0,0]);world.interact('staff-reader');
 assert.ok(world.observe());
 assert.deepEqual(world.actor.at,f);
}
console.log('GM access and 8 local rooms, 10 cycles');
office().materials=false;moveTo('source');b.tick(4);
assert.match(job().reason,/Chờ bếp/);assert.equal(by().versions.length,1);
office().materials=true;office().absent.push('food-0');b.tick(2);
assert.equal(by().phase,'source');
office().absent=[];moveTo('bring');office().blockedRoute=true;b.tick(4);
assert.match(job().reason,/bị chặn/);assert.deepEqual(by().at,o.stations[0].seat);
office().blockedRoute=false;b.tick(1);
const saved=structuredClone(by()),id=job().id;
b=new Workspace(store);assert.deepEqual(by(),saved);
moveTo('show');assert.ok(by().holding);moveTo('insert');assert.equal(by().holding,undefined);
moveTo('prepare');office().absent.push(job().leader);b.tick(5);assert.equal(by().phase,'prepare');
office().absent=[];moveTo('submit');moveTo('read');moveTo('filed');
assert.equal(by().versions.length,3);assert.equal(job().id,id);
assert.match(job().output,/14:00/);
assert.equal(job().history.filter(e=>e.step==='sign').length,1);
const alt=stepToward(o,0,o.stations[0].seat,[o.stations[1].seat[0]-.8,o.stations[0].seat[1]],{gm:{floor:1,at:[o.x,o.stations[0].seat[1]]}});
assert.ok(alt&&alt[1]!==o.stations[0].seat[1]);
for(const r of offices){
 const one=office().tasks.find(t=>t.owner===workforce.find(p=>p.room===r.index&&p.slot===1)!.id)!;
 assert.equal(one.exchange?.phase,'filed',one.title);
 assert.ok(one.exchange&&!r.stations.some(st=>contained(...one.exchange!.at,st.desk,.21)));
}
console.log('Wait for actual supplier, stock, blockage, detour, meeting, reload, 9 departments, revisions OK');
const sample={now:b.data.minute,rows:[{day:job().day,id:'receipt-7',kind:'deposit',amount:500000,method:'card',folio:'f',stay:'s'}],folios:[{id:'f',stay:'s'}]} as Book;
const copy=JSON.stringify(sample);
const fresh=new Workspace();fresh.setProfile('Test','Anh',540);
reconcile(fresh.data.shift.work!,{book:sample});
assert.equal(JSON.stringify(sample),copy);
assert.match(fresh.data.shift.work!.tasks.find(t=>t.owner==='finance-0')!.output,/receipt-7/);
const go=(at:number)=>b.tick(at-b.data.minute%1440);
go(720);const frozen=JSON.stringify(by());go(809);assert.equal(JSON.stringify(by()),frozen);
go(1020);const cut=office().days[0].rows.find(j=>j.id===id)!;
assert.deepEqual(cut.exchange,by());assert.notEqual(cut.exchange,by());
go(1439);assert.equal(office().days.length,1);assert.equal(office().tasks.filter(j=>j.id===id).length,1);
console.log('V8.3 read-only deposit, lunch, 17:00 cutoff and 23:59 carry OK');
