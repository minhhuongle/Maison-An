import {paidVisit} from './paid-journey';
import assert from 'node:assert/strict';
import { Ray, Vector3 } from 'three';
import { clipCamera } from '../src/pages/hotel-tour/cameraCollision';
import { DoorMotor, officeDoors, suiteLeaf } from '../src/pages/hotel-tour/doors';
import { Journey, spots } from '../src/pages/hotel-tour/journey';
import { boardroom } from '../src/pages/hotel-tour/executiveLayout';

const swing=new DoorMotor([suiteLeaf]);
function stepDoor(n:number,person?:[number,number]){
  for(let i=0;i<n;i++)swing.update(1/60,person?[person]:[]);
}
swing.toggle();stepDoor(12);const part=swing.fraction;
swing.toggle();assert.equal(swing.fraction,part);
stepDoor(4);assert.ok(swing.fraction<part);
swing.toggle();stepDoor(35);assert.ok(swing.open);
// Someone remained under the leaf. Closing must reverse without crossing the person.
swing.request(false);stepDoor(60,[-2.05,1.18]);assert.ok(swing.open);
swing.monitorGuest([-2.05,1.3],[-2.05,1.06],0);
for(let n=0;n<200;n++)swing.monitorGuest([-2.05,1.06],[-2.05,1.06],1/60);
assert.ok(swing.open);
swing.monitorGuest([-2.05,1.06],[-2.05,.62],1);
swing.monitorGuest([-2.05,.62],[-2.05,1.3],1);
assert.ok(swing.open);
swing.monitorGuest([-2.05,1.3],[-2.05,.6],0);
swing.monitorGuest([-2.05,.6],[-2.05,-.5],1.7);assert.ok(swing.open);
swing.monitorGuest([-2.05,-.5],[-2.05,-.5],.1);assert.equal(swing.phase,'CLOSING');
stepDoor(26);assert.equal(swing.phase,'CLOSED');
const eye=new Vector3(-2.05,2,3);
clipCamera(new Vector3(-2.05,1.2,0),eye,[],0,new Ray(),new Vector3(),swing);
assert.ok(eye.z<1.179,'camera blocked by closed suite door');
swing.request(true);stepDoor(30);
eye.set(-3.31,1.2,.61);
clipCamera(new Vector3(-2.05,1.2,.61),eye,[],0,new Ray(),new Vector3(),swing);
assert.ok(eye.x>-2.66,'camera blocked by open suite leaf');

const world=new Journey();
function until(label:string,condition:()=>boolean){
  for(let i=0;i<1600;i++){if(condition())return;world.update(1/30);}
  assert.fail(label+' '+JSON.stringify({actor:world.actor,stage:world.get(),route:world.routeGuide()}));
}
function enter(){
  world.interact('doors');until('doorman',()=>world.get().panel==='doorman');
  world.closePanel();until('lobby',()=>world.get().stage==='lobby');
}
world.interact('entry');enter();
world.interact('desk');until('reception',()=>world.get().panel==='reception');
world.chooseScenario('reserved');paidVisit(world,'505');world.closePanel();
world.interact('lift-call');until('cabin',()=>world.get().lift.phase==='ready');
world.interact('lift-3');until('corridor',()=>world.get().stage==='corridor');
world.interact('locker');until('crossed suite',()=>world.get().stage==='suite'&&world.get().camera==='follow');
assert.ok(world.suiteDoor.open);
until('auto-close',()=>world.suiteDoor.phase==='CLOSED');
assert.equal(world.get().stage,'suite');assert.equal(world.canWalk(-2.05,1.2),false);
assert.ok(spots(world.get()).some(item=>item.id==='bed'));
world.interact('locker');until('open from inside',()=>world.suiteDoor.open);
assert.ok(world.canWalk(-2.05,1.2));
world.walk([-2.05,2.12]);until('leave suite',()=>world.get().stage==='corridor'&&!world.get().destination);
world.interact('locker');until('close from outside',()=>world.suiteDoor.phase==='CLOSED');
world.interact('locker');until('enter again',()=>world.get().stage==='suite');
until('auto-close again',()=>world.suiteDoor.phase==='CLOSED');
world.interact('lift-call');until('return via closed door',()=>world.get().lift.phase==='ready');
world.interact('lift-6');assert.equal(world.get().lift.phase,'ready');
assert.ok(!spots(world.get()).some(s=>s.id==='lift-6'));
for(const dest of [7,2,3,8,4,5,1] as const){
  world.interact('lift-'+dest as 'lift-1');until('guest floor '+dest,()=>world.get().floor===dest&&world.get().lift.phase==='idle');
  if(dest===5)world.closePanel();
  if(dest!==1){world.interact('lift-call');until('recall '+dest,()=>world.get().lift.phase==='ready');}
}
world.reset();world.startManagement();
world.interact('doors');assert.equal(world.get().greeting,undefined);
const approach=(id:'doors'|'staff-reader'|'mg-entry')=>{world.approachTarget(id);until('approach '+id,()=>!world.get().destination)};
approach('doors');world.interact('doors');world.interact('doors');
assert.equal(world.get().greeting,'bow');
until('GM welcome',()=>world.get().greeting==='reception'&&world.get().stage==='lobby'&&!world.get().destination);
world.interact('staff-reader');assert.equal(world.get().staffPhase,'IDLE');
assert.equal(world.chooseStaffFloor(2),false);
approach('staff-reader');
world.interact('staff-reader');until('auto board',()=>world.get().stage==='cabin');
assert.equal(world.chooseStaffFloor(2),true);assert.equal(world.chooseStaffFloor(4),true);
assert.ok(world.chooseStaffFloor(2));until('automatic exit',()=>world.get().staffPhase==='OPEN');assert.equal(world.get().stage,'cabin');
until('executive floor',()=>world.get().floor===6&&world.get().stage==='corridor'&&world.get().staffPhase==='IDLE');
approach('mg-entry');
assert.equal(world.canWalk(boardroom.door[0],boardroom.door[2]),false);
world.interact('mg-entry');until('open meeting',()=>world.meetingDoor.open&&!world.get().action);
assert.ok(world.canWalk(boardroom.door[0],boardroom.door[2]));
world.walk(boardroom.doorInside);until('inside',()=>!!world.get().boardroomInside&&!world.get().destination);
world.interact('mg-entry');until('close inside',()=>world.meetingDoor.phase==='CLOSED'&&!world.get().action);
assert.equal(world.canWalk(boardroom.door[0],boardroom.door[2]),false);
assert.ok(spots(world.get()).some(item=>item.id==='mg-desk'));
world.interact('mg-entry');until('reopen inside',()=>world.meetingDoor.open&&!world.get().action);
world.walk(boardroom.doorHall);until('outside',()=>!world.get().boardroomInside&&!world.get().destination);
world.interact('mg-entry');until('close outside',()=>world.meetingDoor.phase==='CLOSED'&&!world.get().action);
assert.equal(officeDoors.length,1);assert.equal(officeDoors[0].room.id,'admin');
const office=officeDoors[0];
world.interact(office.id);until('open office',()=>!!world.officeDoors.get(office.id)?.open);
const [ox,oz]=office.room.open;
world.walk([ox,oz-1.31]);until('inside office',()=>world.actor.at[1]<oz-1&&!world.get().destination);
world.walk([ox,oz+.84]);until('outside office',()=>world.actor.at[1]>oz+.63&&!world.get().destination);
world.interact(office.id);until('close office',()=>world.officeDoors.get(office.id)?.phase==='CLOSED');
approach('mg-entry');
const board=world.meetingDoor;board.request(true);until('reopen',()=>board.open);
for(let i=0;i<29;i++)world.update(1);
assert.ok(board.open);
world.executiveWalkers.set('A19',[boardroom.door[0],boardroom.door[2]]);world.update(1.1);assert.ok(board.open);
world.executiveWalkers.clear();world.update(2);assert.ok(board.open);
board.request(false);until('manual close',()=>board.phase==='CLOSED');
for(const dest of [1,2,3,4,5,6,7,8,1,2]){
  approach('staff-reader');world.interact('staff-reader');world.interact('staff-reader');
  until('auto boarding',()=>world.get().staffPhase==='BOARDING');
  assert.equal(world.chooseStaffFloor(dest),false);
  until('in',()=>world.get().stage==='cabin');
  assert.equal(world.get().camera,'pov');
  assert.equal(world.actor.look,Math.PI/2,'The last step must leave the staff panel centred');
  assert.equal(world.chooseStaffFloor(9),false);assert.ok(world.chooseStaffFloor(dest));
  until('moving',()=>world.get().staffPhase==='MOVING');world.interact('staff-exit');assert.equal(world.get().stage,'cabin');
  until('arrival',()=>world.get().staffPhase==='OPEN');
  assert.equal(world.get().floor,[1,6,7,2,3,8,4,5][dest-1]);
  until('exit',()=>world.get().staffPhase==='IDLE');
  assert.equal(world.get().camera,'follow');
  assert.ok(world.canWalk(...world.actor.at));
  if(dest>=4&&dest<=7){
    const target=spots(world.get()).find(s=>s.id.startsWith('room-key-'))!;
    assert.ok(target);
    world.canInspectEmptyRoom=id=>target.id==='room-key-'+id;
    world.interact(target.id);until('room entry',()=>world.suiteDoor.open&&world.get().stage==='suite'&&!world.get().destination);
    world.interact('lift-call');until('room exit',()=>world.get().stage==='corridor'&&!world.get().suiteId);
    world.cancelWalk();

  }
}
world.setManagementSurface();
world.setManagementSurface('phone');const pos=[...world.actor.at];
world.keys.add('w');world.interact('mg-entry');world.walk(boardroom.doorInside);world.update(.16);
assert.deepEqual(world.actor.at,pos);assert.equal(world.meetingDoor.phase,'CLOSED');
world.reset();
assert.equal(world.get().boardroomVisited,undefined);
assert.equal(world.suiteDoor.phase,'CLOSED');
console.log('Door V3 · guest crossings, reversals, blocked sweep, reopen from both sides, boardroom, '+officeDoors.length+' department doors, overlay and reset passed.');
