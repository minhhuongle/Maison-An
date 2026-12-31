import {paidVisit} from './paid-journey';
import assert from 'node:assert/strict';
import {Journey,distance,spots} from '../src/pages/hotel-tour/journey';
import {storyBuilding as b} from '../src/pages/hotel-tour/building';
import {departments,paRooms,roomById} from '../src/pages/hotel-tour/pa01';
import {dayKey,inventory,occupancy,record} from '../src/pages/hotel-tour/roomLedger';
import {landmarks,rings,districtCells} from '../src/pages/hotel-tour/district';
import {Workspace} from '../src/pages/hotel-tour/management/simulation/workspace';

assert.deepEqual(rings,[250,500,1000,2500,5000,10000]);
assert.equal(landmarks.length,17);
for(const [name,x,z,r,heading] of landmarks){
  assert.ok(Math.abs(r-Math.hypot(x,z))<.17,name);
  if(r)assert.ok(Math.round((Math.atan2(x,-z)*180/Math.PI+360)%360)===heading,name);
}
const cells=districtCells(false);
assert.ok(Math.max(...cells.map(c=>Math.hypot(c.x,c.z)))>=9500);
console.log('W10',cells.length,'urban volumes',landmarks.length,'markers');
assert.equal(new Set(paRooms.map(r=>r.roomId)).size,25);
assert.equal(new Set(paRooms.map(r=>r.fixtureId('lamp'))).size,25);
assert.deepEqual([2,3,8,4].map(n=>paRooms.filter(r=>r.floor===n).length),[7,7,6,5]);
assert.equal(roomById('404')?.bed,'Twin');
assert.equal(roomById('405')?.lounge,true);
const ledger=inventory(540);
assert.deepEqual(occupancy(ledger,0),{rooms:23,sold:11,net:22000000,adr:2000000,revpar:22000000/23,occupancy:1100/23});
assert.equal(record(ledger,0,'401','available',0,0,'A05'),false);
assert.equal(record(ledger,0,'401','available',0,0,'A02'),true);
assert.equal(record(ledger,0,'402','available',0,0,'A02'),false);
assert.equal(occupancy(ledger,0).sold,10);
for(const r of paRooms)assert.ok(record(ledger,1,r.roomId,'maintenance',0,ledger.entries.length,'A02'));
assert.equal(occupancy(ledger,1).revpar,null);
for(const r of paRooms)assert.ok(record(ledger,2,r.roomId,'sold',1000000,ledger.entries.length,'A02'));
assert.equal(occupancy(ledger,2).occupancy,100);
const memory=new Map<string,string>();
const storage={getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)} as unknown as Storage;
const equipment=new RoomFixtures(storage);
equipment.write('404',{lamp:false,curtain:true,minibar:true,shower:true});
equipment.write('403',{lamp:true,curtain:false});
const reloaded=new RoomFixtures(storage);
assert.deepEqual(reloaded.read('404'),{lamp:false,curtain:true,minibar:true});
assert.deepEqual(reloaded.read('403'),{lamp:true,curtain:false});
assert.deepEqual(reloaded.read('999'),{});
const stale=reloaded.read('404');stale.lamp=true;
assert.equal(reloaded.read('404').lamp,false);
console.log('W05 separate lamp, curtain and minibar after reload, no shower restored');
const board=new Workspace(storage);
board.setProfile('Bối','Chị',540);
const day=dayKey(board.data.minute);
assert.ok(record(board.data.pa01,day,'401','available',0,0,'A02'));board.saveBusiness();
assert.equal(occupancy(new Workspace(storage).data.pa01,day).sold,10);
console.log('W21 PA01 11/20, denial, stale revision, full, zero, cancellation, reload');
board.dial([]);const group=board.call!;
assert.equal(group.group,true);assert.deepEqual(group.participants,[]);
board.connectCall(group.id);assert.equal(group.state,'active');
assert.equal(board.send('Đi họp nhé',[],true).rows[0].thread,group.id);
board.send('Tất cả bộ phận',[],true);assert.equal(board.data.meetings.length,1);board.hangup();
board.dial(['A05'],'A05');const inbound=board.call!;
assert.equal(inbound.state,'ringing');board.hangup('missed');
board.connectCall(inbound.id);assert.equal(inbound.state,'ended');assert.equal(inbound.reason,'missed');
console.log('W16 W18 group conversation, inbound, missed and late answer');
const j=new Journey();
assert.equal(j.serviceCapacity('pool','12:00'),0);
assert.equal(j.serviceCapacity('both','15:00'),0);
assert.equal(j.serviceCapacity('both','14:00'),4);
j.setLifeguards('14:00',0);
assert.equal(j.serviceCapacity('pool','14:00'),0);
assert.equal(j.serviceCapacity('tea','14:00'),4);
console.log('W14 day capacity and lifeguard constraints');
function until(label:string,done:()=>boolean){
 for(let i=0;i<1800;i++){if(done())return;j.update(1/30);}
 throw Error(label+' '+JSON.stringify({at:j.actor.at,stage:j.get().stage,route:j.routeGuide(),floor:j.get().floor,door:j.suiteDoor.phase}));
}
j.startManagement();j.approachTarget('doors');until('entry',()=>!j.get().destination);
j.interact('doors');until('GM lobby',()=>j.get().stage==='lobby'&&!j.get().destination);
for(const d of departments){
 j.walk(d.approach);until(d.name,()=>!j.get().destination);assert.ok(distance(j.actor.at,d.approach)<.06,d.name);
}
assert.ok(j.planTrip(6,'mg-entry'));until('staff hall',()=>!j.get().destination);assert.ok(j.canReachLift());
j.interact('staff-reader');until('inside',()=>j.get().stage==='cabin');assert.ok(j.chooseStaffFloor(2));
until('guided',()=>j.get().floor===6&&!j.trip&&!j.get().destination&&j.get().staffPhase==='IDLE');
assert.ok(distance(j.actor.at,[1.13,-8.38])<.1);
console.log('W03 W07 W13 desks',departments.length,'shaft separation',distance([b.lift.x,b.lift.z],[b.staffLift.x,b.staffLift.z]));
for(const room of paRooms){
 j.reset();j.interact('entry');j.interact('doors');until('arrival',()=>j.get().panel==='doorman');
 j.closePanel();until('lobby',()=>j.get().stage==='lobby');j.interact('desk');until('desk',()=>j.get().panel==='reception');
 j.chooseScenario('walk-in');assert.equal(j.confirmRoom('999'),false);assert.equal(j.confirmRoom(room.roomId),false);
 const settle=paidVisit(j,room.roomId);
 j.closePanel();assert.equal(j.planTrip(6,'mg-entry'),false);j.interact('lift-call');until('guest lift',()=>j.get().lift.phase==='ready');
 j.interact(('lift-'+room.floor) as 'lift-2');until('gallery',()=>j.get().stage==='corridor'&&!j.get().destination);
 assert.equal(spots(j.get()).filter(p=>p.id==='locker'||p.id.startsWith('room-key-')).length,paRooms.filter(r=>r.floor===room.floor).length);
 j.interact('locker');until('enter '+room.roomId,()=>j.get().stage==='suite'&&j.get().camera==='follow');
 assert.equal(j.get().suiteId,room.roomId);
 j.interact('bed');until('rest',()=>j.get().action==='LYING');j.endActivity();until('stand',()=>!j.get().interaction);
 for(const id of ['tv','wardrobe','shower','minibar'] as const){
   j.roomService(id);
   until('amenity '+id+' '+room.roomId,()=>id==='tv'?j.get().action==='SITTING':j.get().panel===({wardrobe:'wardrobe',shower:'bath',minibar:'shop'} as const)[id]);
   if(id==='minibar'){j.tasteMinibar('Nước');assert.equal(j.get().pose,'sip');}
   if(id==='tv')assert(j.get().fixtures.tv);
   if(id==='shower')assert(j.get().fixtures.shower);
   j.leaveService();
   assert(!j.get().interaction&&!j.get().fixtures.shower&&!j.get().fixtures.minibar&&!j.get().fixtures.tv&&j.get().camera==='follow');
 }
 j.interact('lift-call');until('return '+room.roomId,()=>j.get().lift.phase==='ready');
 j.interact('lift-1');until('home',()=>j.get().stage==='lobby');j.interact('desk');until('checkout',()=>j.get().panel==='confirmed');
 assert.equal(j.checkOut(),false);settle();assert.equal(j.get().keycard,false);
 console.log('W05',room.roomId,room.bed,'checked out');
}
j.dispose();

import {RoomFixtures} from '../src/pages/hotel-tour/roomFixtures';
import {Delivery} from '../src/pages/hotel-tour/delivery';
const freight=new Delivery();
for(let i=0;i<300;i++)freight.update(.05,[10.6,-8.95],true);
assert.equal(freight.phase,'ramp');assert.ok(freight.blocked);assert.equal(freight.door,1);
for(let i=0;i<300;i++)freight.update(.05,[6,0],false);
assert.equal(freight.phase,'wait');assert.equal(freight.door,1);
for(let i=0;i<500;i++)freight.update(.05,[6,0],true);
assert.equal(freight.phase,'delivered');assert.equal(freight.door,0);
console.log('W04',freight.history.join(' '));
