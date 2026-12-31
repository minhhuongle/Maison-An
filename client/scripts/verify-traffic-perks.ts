import assert from 'node:assert/strict';
import {lanes,lightAt,mustBrake,trafficAt,vehicleAt,vehicleLength} from '../src/pages/hotel-tour/transit';
import {apply,createBook,quote,type Command} from '../src/pages/hotel-tour/commerce/ledger';
import {deliveryAt,wallet,freeService,rewards} from '../src/pages/hotel-tour/commerce/loyalty';

let lines=0,queues=0,escaping=0,minGap=Infinity;
for(const [lane,route] of lanes.entries()){
 for(const signal of route.signs){
  const t=signal.arrival+signal.offset;
  for(const at of [t-.3,t,t+.2]){
   assert.equal(mustBrake(signal.target,signal,at),true);
   assert.equal(mustBrake(signal.stopLineS,signal,at),false);
   assert.equal(mustBrake(signal.centerS,signal,at),false);
  }
  assert.equal(mustBrake(signal.target,signal,t+1),false);
 }
 const saved=trafficAt(512.19,5,lane);
 for(let tick=0;tick<2000;tick++){
  const at=tick/100;
  for(let i=0;i<20;i++){
   const car=trafficAt(at,i,lane);

   const dist=(p:number)=>(p-car.progress+route.length)%route.length;
   const gap=dist(trafficAt(at,(i+1)%20,lane).progress);
   assert(gap>vehicleLength);minGap=Math.min(minGap,gap);
   const step=dist(trafficAt(at+.01,i,lane).progress);
   assert(step<route.stride*.03||step>route.length-1e-8);
   const p=vehicleAt(at,i,lane);
   assert(Number.isFinite(p.x+p.z+p.yaw+car.queueTimer));
   if(p.stopped){
    const sign=route.signs.find(x=>x.intersectionId===car.intersectionId)!;
    // A queue can wrap across the lane origin.
    assert(dist(sign.stopLineS)>=vehicleLength/2 && dist(sign.stopLineS)<route.length/2);
    if(car.stopState==='line'){lines++;assert.notEqual(lightAt(at,sign),'green');}
    else {queues++;assert(gap<route.stride);}
   }
   for(const sign of route.signs){
    const [left,back,right,front]=sign.intersectionBounds;
    // Crossing remains occupied until the rear bumper clears the junction.
    const rearX=p.x-Math.sin(p.yaw)*vehicleLength/2,rearZ=p.z-Math.cos(p.yaw)*vehicleLength/2;
    if(((p.x>=left&&p.x<=right&&p.z>=back&&p.z<=front)||
        (rearX>=left&&rearX<=right&&rearZ>=back&&rearZ<=front))&&lightAt(at,sign)==='red'){
     assert(!p.stopped&&step>0);escaping++;
    }
   }
  }
 }
 assert.deepEqual(trafficAt(512.19,5,lane),saved);
}
console.log({lines,queues,escaping,minGap});
assert(lines&&queues&&escaping);

const d=20806, t=d*1440+850;
const owner='visitor',id='F0001';
let b=createBook('AGS:test',t),seq=0;
const act=(command:Command)=>apply(b,{role:'guest',id:owner},'op'+ ++seq,command);
const stay=()=>b.folios[0];
const w=(at=b.now)=>wallet(b,owner,stay(),at);
act({type:'reserve',room:'405',start:d,end:d+2,people:1});
act({type:'pay',id,method:'card',purpose:'advance'});
act({type:'result',id,intent:stay().payment!.id,outcome:'success'});
assert.equal(w().points,0);
act({type:'assign',id});
assert.throws(()=>act({type:'assign',id}));
assert.equal(w().points,120);
assert.equal(wallet(b,'other',stay()).points,0);
const first=structuredClone(b);
const receipt=b.rows.find(r=>r.kind==='arrival')!;
b.rows.push({...receipt});
assert.equal(w().points,120);
b=structuredClone(first);
const testPayment=b.rows.find(r=>r.method==='card')!;
testPayment.amount=quote(stay());
assert.throws(()=>act({type:'benefit',id,perk:'room',pct:10}));
assert.equal(w().points,120);


for(const {cost,pct} of rewards.room){
 b=structuredClone(first);
 const gross=quote(stay());
 act({type:'benefit',id,perk:'room',pct});
 assert.equal(w().points,120-cost);
 assert.equal(quote(stay()),gross*(100-pct)/100);
 assert.throws(()=>act({type:'benefit',id,perk:'room',pct}));
}
assert.throws(()=>act({type:'benefit',id,perk:'tea'}));
b=structuredClone(first);
for(const perk of ['wellness','pool','tea'] as const){
 act({type:'benefit',id,perk});
 assert.throws(()=>act({type:'benefit',id,perk}));
}
for(const item of ['gym','spa','pool']){
 assert(freeService(b,stay(),item));
 act({type:'order',id,item,qty:1,post:false});
 assert.equal(stay().order!.total,0);
 act({type:'serve',id});
 assert(!freeService(b,stay(),item));
}
assert.equal(w().points,20);
const tea:Command={type:'call1807',id,room:'405',order:{kind:'meal',tea:true,food:'',drink:''}};
b.now=t+1;act(tea);
assert(w(t).freeAfternoonTea&&w().teaInTransit);
assert.throws(()=>act({type:'inspect',id}),/1807/);
assert.throws(()=>act(tea));
assert(!deliveryAt(stay(),t+6).tray);
assert(deliveryAt(stay(),t+7).tray?.tea);
b.now=t+11;assert.throws(()=>act(tea));
act({type:'call1807',id,room:'405',order:{kind:'clean'}});
assert(deliveryAt(stay(),t+16).tray?.tea);
assert(!deliveryAt(stay(),t+17).tray);
assert.equal(w(t+16).points,20);
assert.equal(w(t+17).points,30);
b.now=t+21;
act({type:'call1807',id,room:'405',order:{kind:'meal',food:'Phở bò',drink:''}});
assert.equal(w(t+26).points,30);
assert.equal(w(t+27).points,55);
assert.equal(w(t-1).points,0);
assert.equal(w(t-1).has('wellness'),false);
assert.equal(w(t-1).freeAfternoonTea,false);
assert.equal(w(t).has('pool'),true);
assert.equal(w(t).pool,false);
assert.equal(w(t).has('wellness'),true);
assert.equal(w(t+27).points,55);
console.log('Guest isolation, room prices, passes, 1807, tray and rewind OK');
