import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { elevationOrder, executiveFloor, guestLevels, level, physicalFloor } from '../src/pages/hotel-tour/building';
import { boardroom, canUseStaffLift, executiveRooms, executiveVolumes, executiveWalkable, gmSeat, seats, staffLift } from '../src/pages/hotel-tour/executiveLayout';
import { Journey, routeBetween, spots } from '../src/pages/hotel-tour/journey';
import { cameraVolumeFree, clearCameraPath, managerEye, planCameraPath, planShot, shotNames } from '../src/pages/hotel-tour/management/executiveCamera';
import { defaultStrategy, newCampaign, scheduleMeeting } from '../src/pages/hotel-tour/management/engine';
import { makeSlides } from '../src/pages/hotel-tour/management/presentation';
import type { XY } from '../src/pages/hotel-tour/building';

assert.equal(elevationOrder[1].id,executiveFloor);
assert.equal(physicalFloor[executiveFloor],'2');
assert.equal(new Set(guestLevels.map(item=>item.id)).size,5);
assert.ok(guestLevels.every(item=>item.kind!=='room'||item.elevation>level(executiveFloor).elevation));
const [,,w,d]=boardroom.bounds;
assert.ok(w*d>=boardroom.oldArea*2.5);
// PA01 places the ninth office (Administration) behind the boardroom.
assert.deepEqual(executiveRooms.map(room=>room.id),['admin']);
assert.equal(seats.length,16);
assert.equal(new Set(seats.map(seat=>seat.id)).size,16);
assert.equal(new Set(seats.filter(seat=>seat.agent).map(seat=>seat.agent)).size,12);
const free=([x,z]:XY)=>executiveWalkable(x,z,true);
for(const office of executiveRooms) {
  const [x,z]=office.open, side=office.open[0]<office.rect[0];
  const inside:XY=side?[x+.49,z]:[x,z+Math.sign(office.rect[1]-z)*.49];
  assert.ok(free(inside),'Office entrance: '+office.id);
  assert.deepEqual(routeBetween(staffLift.hall,inside,free).at(-1),inside,'Office route: '+office.id);
}
const circuit:XY[]=[[2.55,-5.82],[-9.96,-5.82],[-9.96,.58],[2.55,.58],[2.55,-5.82]];
for(let i=1;i<circuit.length;i++) {
  const a=circuit[i-1],b=circuit[i];
  for(let t=0;t<=1;t+=.01) assert.ok(free([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]),'Full walk around the table');
}
for(const seat of seats) {
  assert.ok(free(seat.approach),'Approach: '+seat.id);
  const route=[staffLift.hall,...routeBetween(staffLift.hall,seat.approach,free)];
  assert.deepEqual(route.at(-1),seat.approach,'Route: '+seat.id);
  for(let i=1;i<route.length;i++) {
    const a=route[i-1],b=route[i];
    for(let t=0;t<=1;t+=.025) assert.ok(free([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]),'Route volume '+seat.id);
  }
}
assert.equal(executiveWalkable(boardroom.door[0],boardroom.door[2],false),false);
assert.equal(executiveWalkable(boardroom.door[0],boardroom.door[2],true),true);
for(const role of ['guest',undefined,null,'operator',1]) assert.equal(canUseStaffLift(role,executiveFloor),false);
for(const role of ['STAFF','DEPARTMENT_MANAGER','GENERAL_MANAGER','AUTHORIZED_EXECUTIVE']) assert.equal(canUseStaffLift(role,executiveFloor),true);
assert.equal(canUseStaffLift('GENERAL_MANAGER',5),true); // RF is a staff stop in PA01.
assert.equal(canUseStaffLift('guest',5),false);

const eyes = shotNames.map((_,i)=>planShot(i,'SIM-H6').eye);
let sampled=0;
for(const eye of eyes) {
  assert.ok(cameraVolumeFree(eye));
  for(const next of eyes) {
    const path=[eye,...planCameraPath(eye,next)];
    assert.deepEqual(path.at(-1),next);
    for(let i=1;i<path.length;i++) {
      assert.ok(clearCameraPath(path[i-1],path[i]));
      sampled+=Math.ceil(path[i-1].distanceTo(path[i])/.065);
    }
  }
}
const [gx,,gz]=gmSeat.anchor;
const paperHeight=level(executiveFloor).elevation+managerEye.sitting+.13;
assert.ok(eyes.every(eye=>eye.y>level(executiveFloor).elevation));
assert.ok(executiveVolumes(true).filter(item=>item.rect[0]===gx&&item.rect[1]===gz).every(item=>item.max<managerEye.sitting));
assert.ok(cameraVolumeFree(new Vector3(gx,paperHeight,gz)));
const lobby = new Journey();
const wait = (test:()=>boolean)=> {
  for(let i=0;i<2400;i++){ if(test()) return; lobby.update(1/30); }
  assert.fail(JSON.stringify(lobby.get()));
};
lobby.interact('entry'); lobby.interact('doors'); wait(()=>lobby.get().panel==='doorman');
lobby.closePanel(); wait(()=>lobby.get().stage==='lobby');
lobby.interact('staff-reader'); wait(()=>Boolean(lobby.get().staffDenied));
assert.equal(lobby.get().staffPhase,'IDLE');
assert.equal(lobby.get().lift.phase,'idle');
assert.equal(lobby.canWalk(...staffLift.cabin),false);
assert.ok(!spots(lobby.get()).some(item=>item.id==='staff-floor'));
const campaign=scheduleMeeting(newCampaign(),'SC01',540);
const base=makeSlides(campaign,defaultStrategy,'en');
const higher=makeSlides(campaign,{...defaultStrategy,budget:{...defaultStrategy.budget,marketing:140}},'en');
assert.equal(base.length,13);
assert.notEqual(base[8].value,higher[8].value);
assert.notDeepEqual(base[9].rows,higher[9].rows);
console.log(JSON.stringify({area:{old:boardroom.oldArea,new:w*d,ratio:w*d/boardroom.oldArea},seats:16,verifiedCameraRoutes:64,sampled,slides:13}));
