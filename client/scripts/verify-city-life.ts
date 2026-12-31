import assert from 'node:assert/strict';
import {occupiedRooms} from '../src/pages/hotel-tour/stayAllocation';
import {inventory} from '../src/pages/hotel-tour/roomLedger';
import {hotelShift,isRfOpen} from '../src/pages/hotel-tour/hotelHours';
import {CityLife,beats,anchorFrame} from '../src/pages/hotel-tour/cityLife';
import {Custody,daysLeft} from '../src/pages/hotel-tour/custody';
import {estateAt} from '../src/pages/hotel-tour/estate';
import {Journey} from '../src/pages/hotel-tour/journey';
import {airport} from '../src/pages/hotel-tour/landmarks/airport';
import {harbour as marina} from '../src/pages/hotel-tour/landmarks/harbour';
import {busDepot as coach} from '../src/pages/hotel-tour/landmarks/busDepot';
import {railway as rail} from '../src/pages/hotel-tour/landmarks/rail';
import {hospital} from '../src/pages/hotel-tour/landmarks/hospital';
import {market} from '../src/pages/hotel-tour/landmarks/market';
import {police} from '../src/pages/hotel-tour/landmarks/police';

for(const day of [0,1440,2880]){
 for(const t of [0,119,120,480,539,540,720,930,1079,1080,1260,1439]){
  assert.equal(isRfOpen(day+t),t<120||t>=540);
  assert.equal(hotelShift(day+t)==='office',t>=540&&t<1080);
 }
}

const stock=inventory(0).nights[0];
const stays=occupiedRooms(new Set());
assert.equal(stays.size,20);
for(const [id,{state}] of Object.entries(stock)){
 if(state==='maintenance')assert(!stays.has(id));
 if(state==='sold')assert(stays.has(id));
}
const live=occupiedRooms(new Set(['407','707','705','407']),stock);
assert(live.has('407')&&live.has('705')&&!live.has('707')&&live.size===20);
assert.deepEqual(occupiedRooms(new Set()),stays);
console.log('PA01 rooms',Array.from(stays).sort().join(','));
const scenery={airport,marina,coach,rail,hospital,market,police};
const blocked=new Set<string>();
const checks=new Map<string,(x:number,z:number,y:number)=>void>();
for(const place of Object.keys(scenery) as (keyof typeof scenery)[]){
 const parts=[...scenery[place](true).parts.values()].flat();
 const check=(x:number,z:number,y:number)=>{
   for(const {at:[a,b,c],size:[u,v,w]} of parts)if(b+v/2>y+.25&&b-v/2<y+1.71&&
     Math.abs(x-a)<u/2+.22&&Math.abs(z-c)<w/2+.22)
      blocked.add(place+' y='+y+' fixture '+[a,b,c,u,v,w].join(','));
 };
 checks.set(place,check);
 for(const [a,b,c,d,y] of beats[place]){
   for(let i=0;i<=60;i++)check(a+(c-a)*i/60,b+(d-b)*i/60,y);
 }
}
console.log('Staff route obstructions:',[...blocked].slice(0,18));
const sim=new CityLife(),minute=(t:number,rate=1)=>sim.step(1/30,rate,t%1440,'test',Math.floor(t/1440),true);
minute(0);
const origins=sim.staff.map(a=>[a.x,a.z]);
for(let i=0;i<90;i++)minute(i/60);
for(const [i,a] of sim.staff.entries()){
 assert.ok(Math.hypot(a.x-origins[i][0],a.z-origins[i][1])>.001,a.place);
}
console.log('Patrol beats',Object.entries(beats).map(([k,v])=>[k,v.length]));
const conflict=estateAt('test',0).conflict;
let overlaps=0,peakTaxi=0,minGap=Infinity;
for(let i=0;i<14400;i++){
 minute(i/10);
 peakTaxi=Math.max(peakTaxi,...sim.taxiLoads);
 assert.equal(sim.taxiLoads.reduce((n,v)=>n+v,0),sim.visitors.filter(a=>a.phase==='ride').length);
 if(sim.shift)for(const a of sim.bins)for(const b of sim.bins){
   if(a.i!==b.i)minGap=Math.min(minGap,Math.hypot(a.binX-b.binX,a.binZ-b.binZ),Math.hypot(a.x-b.binX,a.z-b.binZ));
 }
 for(const [index,a] of sim.visitors.entries()){
  if(a.phase==='visit'&&a.place==='rooftop')assert(isRfOpen(sim.minute),'visitor on a closed RF');
  if(a.phase==='ride'||a.phase==='custody')continue;
  const f=anchorFrame(a.place),x=a.x-f.x,z=a.z-f.z,s=Math.sin(f.yaw),c=Math.cos(f.yaw);
  checks.get(a.place)?.((x*c-z*s)/f.k,(x*s+z*c)/f.k,a.y);
  assert(!sim.staff.some(b=>b.place===a.place&&Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)<.4),a.place);
  for(const other of sim.visitors.slice(index+1))if(a.phase===other.phase&&a.place===other.place&&Math.hypot(a.x-other.x,a.z-other.z)<.59)overlaps++;
 }
}
console.log('Visitor obstructions', [...blocked], 'peak taxi seats',peakTaxi,'cart clearance (centres)',minGap);
assert(peakTaxi>0&&peakTaxi<=3);
assert(minGap>.8);
console.log('Daily transfers',sim.origins,sim.visits,'overlaps',overlaps);
assert.equal(overlaps,0);
assert(Object.values(sim.visits).every(n=>n>0)&&Object.values(sim.origins).every(n=>n>0));
assert.equal(sim.custody.cases.size,2);
console.log(sim.custody.log);
for(const [id,duration] of [[0,3],[1,5]]){
 const c=sim.custody.cases.get(id)!;
 assert.equal(c.until!-c.admitted!,duration*1440);
 assert.equal(sim.custody.occupied[c.cellIndex!],id);
 assert.equal(daysLeft(c,c.admitted!+1440),duration-1);
}
const ledger=new Custody();
for(let id=0;id<9;id++)assert(ledger.arrest(id,'fight',0));
assert(!ledger.arrest(0,'fight',1));
ledger.settle(600);
assert.equal(new Set(ledger.occupied).size,8);
assert.equal(ledger.waiting.length,1);
ledger.settle(5000);
assert.equal(ledger.cases.get(8)?.cellIndex,0);
assert.equal(ledger.waiting.length,0);
for(const [i,t] of [[0,conflict+19+3*1440],[1,1339+5*1440]]){
 minute(t-1);assert(sim.custody.cases.has(i));
 minute(t);assert(!sim.custody.cases.has(i));
 assert.equal(sim.visitors[i].phase,'custody');
 minute(t+8);assert.notEqual(sim.visitors[i].phase,'custody');
 assert(!sim.custody.arrest(i,'fight',t+1));
 console.log('Released',sim.custody.log.find(e=>e.id===i&&e.action==='Mãn hạn'));
}
// Recreate scene resources mid-sentence, including inmates admitted on prior days.
minute(1440*4+1400);
const before=sim.custody.occupied.slice(),records=Array.from(sim.custody.cases.values());
assert.equal(new Set(before.filter(n=>n!==undefined)).size,8);
sim.releaseScene();
assert.equal(sim.custody.cases.size+sim.staff.length+sim.bins.length+sim.taxiLoads.reduce((a,b)=>a+b,0),0);
minute(1440*4+1400);
assert.deepEqual(sim.custody.occupied,before);
assert.deepEqual(Array.from(sim.custody.cases.values()),records);
console.log('Cross-day recovery',before,'cases retained',records.length);
minute(1339);
assert.equal(sim.custody.cases.size,2);
for(const t of [1319,1320,1350,1420,1440,1799,1800,1801]){
 minute(t);
 console.log(t,sim.shift,sim.sanitationWorkers,sim.plantOperators.length,sim.bins[0].state,sim.bins[0].fill);
 assert.equal(sim.sanitationWorkers,10);assert.equal(sim.plantOperators.length,5);
 assert.equal(sim.shift,t>=1320&&t<1800);
 assert(sim.bins.every(b=>Number.isFinite(b.binX+b.binZ+b.yaw)));
 if(t===1319)assert(sim.bins.every(b=>b.state==='rest'&&!b.delivered));
 if(t===1320)assert(sim.bins.every(b=>b.state==='depart'&&b.walking));
 if(t===1800)assert(sim.bins.every(b=>b.state==='home'&&!b.fill));
 if(t===1420)assert(sim.bins.every(b=>b.fill===3&&b.walking));
 if(t===1801)assert(sim.bins.every(b=>!b.fill&&b.delivered===3&&b.state==='rest'));
}
// Shift and discharge are reconstructed from the calendar, including seeks.
for(const start of [1320,1480,1640]){
  for(const [offset,load] of [[155.8,'FULL'],[157,'DUMPING'],[158.1,'EMPTY']] as const){
    minute(start+offset);
    assert.equal(sim.bins.length,10);
    assert(sim.bins.every(b=>b.load===load&&Number.isFinite(b.tip)&&b.tip>=0&&b.tip<=1));
    assert(sim.bins.every(b=>load==='DUMPING'?b.tip===.5:b.fill===(load==='FULL'?3:0)));
    assert.equal(sim.plantOperators.filter(a=>a.action==='receive').length,load==='DUMPING'?1:0);
    console.log('Plant reception',start+offset,load,'x',sim.bins.length);
  }
}
const duties=new Set<string>();
for(let frame=0;frame<240;frame++){
  sim.step(.1,1,600,'test',2,true);
  assert(sim.bins.every(r=>r.state==='rest'&&r.load==='EMPTY'&&!r.tip));
  for(const a of sim.plantOperators){
    assert(a.z>=98&&a.z<99&&a.y===.13);
    duties.add(a.action);
  }
}
assert.deepEqual(duties,new Set(['patrol','inspect','weigh','sort','isolate','generate','filter']));
console.log('Operator duties',...duties);
for(const speed of [1,2,3]){
 const w=new Journey();w.city.step(.1,speed,1380,'test',0,true);
 assert(Math.abs(w.city.seconds-.1*speed)<.00001);
 w.city.step(.1,0,1380,'test',0,true);
 assert(Math.abs(w.city.seconds-.1*speed)<.00001);
 if(speed===1)w.reset();else if(speed===2)w.rewindOperations();else w.dispose();
 assert.equal(w.city.seconds,0);
 assert.deepEqual([w.city.sanitationWorkers,w.city.staff.length,w.city.custody.cases.size,w.city.visitors.length,w.city.custody.occupied.filter(n=>n!==undefined).length],[0,0,0,0,0]);
}
assert.equal(blocked.size,0);
assert.equal(overlaps,0);
console.log('PASS city life');
