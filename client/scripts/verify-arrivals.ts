import assert from 'node:assert/strict';
import {advanceVisits,atCounter,guests,inLine,type Conditions} from '../src/pages/hotel-tour/commerce/arrivals';
import {apply,balance,canBook,createBook,day,remaining,rooms,type Book} from '../src/pages/hotel-tour/commerce/ledger';
import {inventory} from '../src/pages/hotel-tour/roomLedger';
import {guestNarration,guestVoice} from '../src/pages/hotel-tour/commerce/guestNarration';
import {restPoint} from '../src/pages/hotel-tour/commerce/guestRoom';

const base=20500*1440;
function start(m:number,seed=7){
 const b=createBook('test',base+m);
 const c:Conditions={stock:inventory(base),busy:[],linen:true,blocked:false,lift:false,tea:true};
 b.arrivals={serial:0,next:b.now,seed,queue:[],turnovers:[],journal:[]};
 return {b,c};
}
const advance=(b:Book,c:Conditions,n:number)=>advanceVisits(b,b.now+n,()=>{},c);
{
 const {b,c}=start(550);
 c.stock.nights[day(base)]={};
 advance(b,c,0);
 assert.equal(new Set(guests(b.arrivals).slice(0,4).map(v=>v.room![0])).size,4);
 advance(b,c,2);
 assert.equal(b.folios.filter(f=>f.state==='in').length,5);
 advance(b,c,28);
 const inside=guests(b.arrivals).filter(v=>v.phase==='stay');
 const points=inside.map(v=>restPoint(v)!);
 assert.equal(new Set(points.map((p,i)=>inside[i].room![0]+'/'+p.at.join(','))).size,inside.length);
 assert(inside.some(v=>v.solo&&v.rest?.isOccupied));
 assert(points.some(p=>!p.bed));
 for(const v of inside){
  const r=rooms.find(r=>r.roomId===v.room)!,p=restPoint(v)!;
  if(p.bed){
   assert.equal(p.yaw,r.side===1?Math.PI:0);
   assert(Math.abs(p.at[1]-(r.door[1]+r.side*(r.rect[3]-1.53)))<.1);
   if(r.bed==='Twin')assert(Math.abs(Math.abs(p.at[0]-r.x)-.614)<.001);
  }else assert.equal(p.at[0],r.x-r.width/2+.93);
 }
 const blocked=start(535);
 blocked.c.busy=['A33'];
 advance(blocked.b,blocked.c,11);
 assert.deepEqual(guests(blocked.b.arrivals).filter(inLine).map(v=>v.position),[1,2,3,4,5]);
 console.log('Four eligible floors, king, twin, stool, solo guest, four-second check-in and five queue places OK');
}
{
 const en={name:'English Natural',lang:'en-GB',localService:true};
 const vi={name:'Tiếng Việt',lang:'vi-VN',localService:true};
 const fr={name:'French',lang:'fr-FR',localService:true};
 assert.equal(guestVoice([en,vi]),vi);
 assert.equal(guestVoice([fr,en]),en);
 assert.equal(guestVoice([fr]),undefined);
 assert.equal(guestVoice([]),undefined);
 for(const minute of [820,1085]){
  const {b,c}=start(minute,10);
  advance(b,c,minute===820?14:1);
  const v=guests(b.arrivals).find(g=>g.phase==='offer')!;
  const caption=v.line;
  assert.equal(guestNarration(v,vi),caption);
  const english=guestNarration(v,en)!;
  if(minute===820)assert.match(english,/14:00, for 450,000 Vietnamese dong per person/);
  else{
   const room=rooms.find(r=>r.roomId===v.room)!;
   assert(english.includes(room.roomId+', for '+room.price.toLocaleString('en-US')));
  }
  assert.equal(v.line,caption);
 }
 console.log('Vietnamese subtitles, Vietnamese priority, English room and tea prices, silent fallback OK');
}
{
 for(const minute of [0,359,360,389,390,1319,1320,1439]){
  const {b,c}=start(minute);
  advance(b,c,0);
  const a=b.arrivals!;
  assert.deepEqual(guests(a).map(v=>v.phase),['stay','stay','stay','stay',minute<1320?'consult':'stay']);
  assert.equal(new Set(guests(a).slice(0,4).map(v=>v.room![0])).size,4);
  assert(guests(a).slice(0,4).every(v=>c.stock.nights[day(base)][v.room!].state==='available'));
  assert(guests(a).slice(0,4).every(v=>v.rest?.isOccupied));
  const snapshot=structuredClone(a);
  advance(b,c,0);
  assert.deepEqual(a,snapshot);
  if(minute<1320)assert.equal(a.next-b.now,1);
  if(minute>=1320)assert(guests(a).every(g=>g.due>=base+1440+390));
 }
 console.log('Opening, curfew, last minute of day and paused timeline OK');
}
{
 const {b,c}=start(535);
 advance(b,c,0);
 assert.deepEqual(guests(b.arrivals).map(g=>g.phase),['stay','stay','stay','stay','consult']);
 assert.equal(b.folios[0].state,'in');
 c.lift=true;advance(b,c,53);
 assert.equal(guests(b.arrivals).filter(g=>g.bell).length,2);
 const assigned=guests(b.arrivals).filter(g=>g.bay!==undefined);
 assert.equal(new Set(assigned.map(g=>g.bay)).size,assigned.length);
 assert.deepEqual(assigned.filter(g=>g.bell).map(g=>g.bell).sort(),[1,2]);
 const solo=assigned.find(g=>g.solo)!;
 assert(solo&&!solo.bell);
 assert.equal(solo.since-b.arrivals!.journal.find(e=>e.id===solo.id&&e.line.includes('thẻ phòng'))!.at,1);
 assert(!b.rows.some(r=>r.by==='A35'));
 c.lift=false;advance(b,c,35);
 assert(b.rows.some(r=>r.by==='A35'));
 assert(!b.rows.some(r=>r.folio===solo.folio&&r.by==='A35'));
 assert(b.folios.every(f=>!['405','406'].includes(f.room)));
 console.log('Preload, both bellboys, lift priority, delivery OK');
}
{
 const {b,c}=start(820,10);
 const places=remaining(b,'tea','14:00');
 advance(b,c,15);
 const f=b.folios.find(f=>f.ticket)!;
 assert.equal(f.slot,'14:00');
 assert.equal(remaining(b,'tea','14:00'),places-f.people);
 c.busy=['A47'];advance(b,c,15);assert.equal(f.state,'ticket');
 assert(b.arrivals!.serial>=3);
 c.busy=[];advance(b,c,20);
 assert.equal(f.state,'used');assert.equal(balance(b,f),0);
 assert.equal(b.rows.filter(r=>r.item==='tea'&&r.folio===f.id).length,1);
 console.log('Tea reservation, conflicting shift, one redemption OK');
}
{
 const {b,c}=start(1110);
 for(const r of rooms)c.stock.nights[day(base)][r.roomId]={state:'maintenance',net:0};
 advance(b,c,20);assert.equal(b.folios.length,0);
 assert(b.arrivals!.journal.some(e=>e.line.includes('chưa có chỗ')));
 const guest=createBook('manual',base+535);
 advanceVisits(guest,base+1439,()=>{});
 assert(!guest.arrivals&&guest.folios.length===0);
 console.log('Maintenance, sold out and guest-only isolation OK');
}
{
 const {b,c}=start(850);c.tea=false;
 advance(b,c,1);
 const target=guests(b.arrivals).find(v=>v.phase==='offer')!.room!;
 apply(b,{role:'guest',id:'human'},'direct',{type:'reserve',room:target,start:day(base),end:day(base)+1,people:1});
 advance(b,c,4);
 assert.deepEqual(b.folios.filter(f=>f.room===target).map(f=>f.owner),['human']);
 console.log('Concurrent player reservation wins OK');
}
{
 const {b,c}=start(1340);advance(b,c,0);
 assert.deepEqual(guests(b.arrivals).map(v=>v.phase),Array(5).fill('stay'));
 advance(b,c,99);
 assert.equal(b.arrivals!.serial,5);
 assert(b.folios.every(f=>f.state==='in'));
 advance(b,c,390);
 assert(!b.rows.some(r=>r.kind==='departure'));
 c.linen=false;
 advance(b,c,150);
 const f=b.folios.find(f=>f.id===b.arrivals?.cleaning?.folio)!;
 assert(f);assert.equal(balance(b,f),0);assert.equal(b.rooms[f.room],'dirty');
 assert(!canBook(b,f.room,day(b.now),day(b.now)+1,1));
 c.linen=true;c.busy=['A37'];advance(b,c,4);
 assert.equal(b.arrivals?.cleaning?.phase,'linen');
 assert(b.arrivals?.journal.some(e=>e.line.includes('Lấy khăn, ga và gối')&&e.line.includes(f.room)));
 advance(b,c,41);
 assert.equal(b.rooms[f.room],'inspect');
 c.busy=[];advance(b,c,12);
 assert(!b.rooms[f.room]);
 assert.equal(b.rows.filter(r=>r.label==='Đạt nghiệm thu'&&r.folio===f.id).length,1);
 console.log('Curfew, overnight, checkout, linen, inspection OK');
}
{
 const {b,c}=start(535);
 let other=structuredClone(b);
 const cut:number[]=[];
 advanceVisits(b,b.now+2880,()=>cut.push(b.now%1440),c);
 assert.deepEqual(cut,[1020,1439,1020,1439]);
 let queued=0,peak=0,walkers=0,rentals=0,beds=0,resting=0;
 const seen=new Set<string>(),rests=new Set<string>();
 for(let i=0;i<2880;i++){
  const before=other.arrivals!.serial;
  advance(other,c,1);
  if(i===350)other=structuredClone(other);
  const list=guests(other.arrivals);
  if(other.now%1440>=1320)assert.equal(other.arrivals!.serial,before);
  else if(other.now%1440>=360)assert(list.length>=6);
  peak=Math.max(peak,list.length);
  assert(list.length<=10);
  if(i>=16)assert(list.filter(v=>v.phase==='stay').length>=5);
  for(const v of list){
   if(v.walkSide&&!seen.has(v.id)){
    seen.add(v.id);walkers++;if(!v.slot&&v.phase!=='stroll')rentals++;
   }
   if(v.phase==='stay'&&!v.rest?.preloaded&&!rests.has(v.id)){
    rests.add(v.id);resting++;if(v.rest?.isOccupied)beds++;
   }
  }
  const bells=[...list,...other.arrivals!.bells??[]].filter(g=>g.bell).map(g=>g.bell);
  assert.equal(new Set(bells).size,bells.length);
  assert(list.filter(atCounter).length<=1);
  const positions=list.filter(inLine).map(g=>g.position);
  assert(positions.length<=5&&positions.every(p=>p&&p<=5));
  assert.equal(new Set(positions).size,positions.length);
  queued+=positions.length;
  const active=other.folios.filter(f=>f.state==='in');
  assert(active.length);
  assert.equal(new Set(active.map(f=>f.room)).size,active.length);
 }
 assert(queued&&peak===10);
 console.log({peak,walkers,rentals,resting,beds});
 assert.deepEqual(b.rows,other.rows);
 assert.deepEqual(b.arrivals,other.arrivals);
 assert(b.folios.some(f=>f.ticket&&f.state==='used'));
 assert(b.folios.some(f=>f.state==='closed'));
 console.log('Density, queue, fast forward, reload, two days, four report boundaries OK',b.folios.length);
}
