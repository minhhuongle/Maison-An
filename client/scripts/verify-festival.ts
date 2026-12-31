import assert from 'node:assert/strict';
import {estateAt} from '../src/pages/hotel-tour/estate';
import {bannerFlight} from '../src/pages/hotel-tour/timetable';
import {ceremonies,completed,deliveries,Festival,giftAt,leg,lionPosition,maxActiveGifts,moonUp,showSeconds,sleighPose,springDance,wish} from '../src/pages/hotel-tour/festival';

let minGap=Infinity,closest=0;
for(let i=0;i<144000;i++){
 const m=i/100,a=bannerFlight(m,0),b=bannerFlight(m,1);
 const gap=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 if(gap<minGap){minGap=gap;closest=m}
 assert(Number.isFinite(gap));
 if(m>=490&&m<1065)assert(gap>63.9&&a.state==='orbit'&&b.state==='orbit');
}
console.log('minimum separation incl. taxi',minGap,closest);
assert(minGap>15);
for(let i=0;i<200;i++){
 const key='wedding'+i,d=(m:number)=>estateAt(key,m);
 const s=new Festival();
 s.sync(key,502,d(502),0);
 s.preview(d(502),0);
 assert(!s.active);
 assert(!springDance('Đông',d(502))&&springDance('Xuân',d(502))&&springDance('Thu',d(552)));
 const end=d(1439),pool=completed(end);
 assert(pool.length===2);
 const read=()=>s.active;
 s.sync(key,1439,end,10);
 const first=read()!;
 assert(pool.includes(first.pair));
 assert(wish(first.pair).startsWith('2 bạn '));
 assert(!first.pair.includes('undefined'));
 s.preview(end,11);
 assert.notEqual(read()!.pair,first.pair);
 s.stop();
 s.sync(key,300,d(300),12);
 assert(!read()&&!s.bookings.length);
 s.sync(key,1439,end,13);
 assert.equal(read()?.pair,first.pair);
 for(const kind of ceremonies){
  s.complete(kind,end,15);assert.equal(read()?.kind,kind);
  assert(pool.includes(read()!.pair));
  s.finish(15+showSeconds);assert(!read());
 }
 s.reset();assert(!s.bookings.length);
}
assert.equal(moonUp(1080),true);assert.equal(moonUp(329),true);assert.equal(moonUp(330),false);
assert(!moonUp(560));
const roofs=new Set<number>();
for(let i=0;i<leg*deliveries.length*100;i++){
 const t=i/100,car=sleighPose(t);
 assert(Object.values(car).every(Number.isFinite));
 assert.deepEqual(sleighPose(t),car);
 let live=0;
 for(let slot=0;slot<maxActiveGifts;slot++){
  const gift=giftAt(t,slot);
  if(!gift)continue;
  live++;
  assert(gift.y>deliveries[gift.step%deliveries.length].y);
  if(gift.age===0){
   roofs.add(gift.step);
   assert.equal(gift.x,car.x);assert.equal(gift.z,car.z);
  }
 }
 assert(live<=1);
 for(const side of [-1,1]){
  const {x,z}=lionPosition(side,t);
  assert(Math.abs(x)-.68>1.04&&Math.abs(x)+.68<3);
  assert(z+1.2<16.9&&z-1.2>10);
 }
}
assert.equal(roofs.size,47);
console.log('PASS',roofs.size,'destinations, 200 sessions, replay, night gate, TTL and carpet bounds');
