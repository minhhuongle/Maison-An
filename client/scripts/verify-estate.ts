import assert from 'node:assert/strict';
import {FLOOR_CONFIG,level,physicalFloor,roomFloors,storyBuilding} from '../src/pages/hotel-tour/building';
import {staffDestinations,executiveWalkable} from '../src/pages/hotel-tour/executiveLayout';
import {paRooms} from '../src/pages/hotel-tour/pa01';
import {estateAt,tableSites,parkingFee,executiveReceipts} from '../src/pages/hotel-tour/estate';
import {createBook} from '../src/pages/hotel-tour/commerce/ledger';
import {totals} from '../src/pages/hotel-tour/commerce/settlement';
import {Journey} from '../src/pages/hotel-tour/journey';
assert.deepEqual(staffDestinations.map(f=>physicalFloor[f]),['1','2','3','4','5','6','7','RF']);
for(const [i,f] of FLOOR_CONFIG.entries()){
 if(i)assert(Math.abs(f.elevation-FLOOR_CONFIG[i-1].elevation-FLOOR_CONFIG[i-1].height)<1e-6);
}
for(const floor of roomFloors){
 const rooms=paRooms.filter(r=>r.floor===floor);
 assert.deepEqual([-1,1].map(side=>rooms.filter(r=>r.side===side).length),floor===4?[5,0]:floor===8?[3,3]:[4,3]);
 assert.deepEqual(rooms.map(r=>r.roomId),rooms.map((_,i)=>level(floor).label+'0'+(i+1)));
 assert(rooms.every(r=>r.roomId.startsWith(level(floor).label)));
}
assert.equal(new Set(paRooms.map(r=>r.roomId)).size,paRooms.length);
for(const side of [-1,1])assert.equal(tableSites.filter(t=>t.side===side).length,20);
for(const p of tableSites){
 const l=storyBuilding.lift;
 assert(Math.abs(p.x-l.x)>2||Math.abs(p.z-l.z)>2);
 assert(tableSites.every(q=>p===q||Math.hypot(p.x-q.x,p.z-q.z)>1.76));
}
assert.equal(parkingFee('VF 3','Trắng',61),0);
assert.equal(parkingFee('VF 3','Đỏ',90),150000);
assert.equal(parkingFee('Sedan','Trắng',60),100000);
const shifts=new Set<number>();
for(let n=0;n<80;n++){
 const start=(20100+n)*1440,id='test-'+n,at=(m:number)=>estateAt(id,start+m);
 const {conflict}=at(0);
 shifts.add(conflict<870?1:2);
 for(const begin of [540,930])assert.equal(at(begin).weddings.filter(w=>w.status==='Khai tiệc').length,2);
 for(const end of [870,1260])assert(!at(end).weddings.some(w=>['Khai tiệc','Thu dọn'].includes(w.status)));
 assert.equal(at(conflict).weddings.filter(w=>w.status==='Tranh cãi').length,2);
 assert.equal(at(conflict+11).penalty,0);
 const cut=at(conflict+12);
 assert.equal(cut.weddings.filter(w=>w.status==='Hủy hôn').length,2);
 assert.equal(cut.penalty,2*cut.weddings.reduce((v,t)=>v+(t.status==='Hủy hôn'?t.contract:0),0));
 const book=createBook('AGS:'+id,start);
 for(const m of [510,1110,1439,conflict+12]){
  const t=totals(book,start+m);
  assert.deepEqual(t.extra,executiveReceipts(at(m)));
  assert.equal(t.variance,0);
  assert.equal(t.income,at(m).total);
 }
 assert.equal(at(1440).total,0);
}
assert.equal(shifts.size,2);
const world=new Journey();
world.startManagement();
for(const floor of [7,1]){
 assert(world.weddingPassage());
 for(let i=0;i<1200&&(world.get().floor!==floor||world.inWeddingPassage);i++)world.update(1/30);
 assert.equal(world.get().floor,floor,JSON.stringify(world.actor));
 assert(world.canWalk(...world.actor.at));
}
assert(executiveWalkable(1.77,3.7,false));
console.log('7 floors + roof, rooms, 40 tables, parking, 80 daily settlements, both wedding shifts, side entrance and return OK');
