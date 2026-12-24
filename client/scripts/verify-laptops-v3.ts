import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { executiveFloor, level } from '../src/pages/hotel-tour/building';
import { boardroom, seats, executiveWalkable } from '../src/pages/hotel-tour/executiveLayout';
import { Journey, distance } from '../src/pages/hotel-tour/journey';
import { cameraVolumeFree } from '../src/pages/hotel-tour/management/executiveCamera';
import { registry } from '../src/pages/hotel-tour/management/simulation/registry';
import { seatingRoute, walkAttendee } from '../src/pages/hotel-tour/management/boardroomWalk';
import { workstation, gmLaptopScale, executiveDeckWidth, executiveDeckDepth, placeLaptop, openAngle, closedAngle } from '../src/pages/hotel-tour/management/laptopMotion';

const field=registry.filter(person=>person.npc);
const assignments=seats.filter(seat=>seat.agent).map((s,i)=>({...s,agent:field[i].id}));
assert.equal(assignments.length,12);
assert.equal(new Set(assignments.map(a=>a.id)).size,12);
assert.ok(field.length>12&&field.every(person=>person.npcLook&&person.npcRef));
const [tx,tz,w,d]=boardroom.table;
const floor=level(executiveFloor).elevation;
const root=new Group(),actor=new Group(),hand=new Group(),device=new Group(),hinge=new Group();
root.position.y=floor;
root.add(actor,device);actor.add(hand);device.add(hinge);
hand.position.set(.306,.52,.08);
let samples=0;
for(const seat of seats.filter(s=>s.agent||s.id==='GM')){
  const dock=workstation(seat), scale=seat.id==='GM'?gmLaptopScale:1;
  const dir=new Vector3(0,0,1).applyQuaternion(dock.rotation);
  const eye=new Vector3(...seat.anchor).sub(dock.point).setY(0).normalize();
  assert.ok(dir.dot(eye)>.99,'display faces '+seat.id);
  assert.ok(!cameraVolumeFree(dock.point.clone().add(new Vector3(0,floor+.1,0))));
  for(const signX of [-1,1])for(const signZ of [-1,1]){
    const p=new Vector3(executiveDeckWidth*.5*signX,0,executiveDeckDepth*.5*signZ).multiplyScalar(scale).applyQuaternion(dock.rotation).add(dock.point);
    assert.ok(Math.hypot(Math.max(0,Math.abs(p.x-tx)-(w-d)/2),p.z-tz)<d/2,seat.id+' laptop corner beyond tabletop');
  }
  if(seat.id==='GM')continue;
  actor.position.set(seat.approach[0],0,seat.approach[1]);actor.rotation.y=seat.yaw;
  for(let i=0;i<=200;i++){
    const amount=1-Math.abs(i-100)/100;
    const phase=placeLaptop(device,hinge,actor,hand,dock,amount);
    assert.equal(root.children.length,2);
    assert.ok(device.position.y>0&&hinge.rotation.x>=openAngle-1e-6&&hinge.rotation.x<=closedAngle+1e-6);
    if(i===0||i===200){
      assert.equal(phase,'carried');assert.equal(hinge.rotation.x,closedAngle);
      assert.ok(device.getWorldPosition(new Vector3()).distanceTo(hand.getWorldPosition(new Vector3()))<.14);
    }
    if(i===100){assert.equal(phase,'desk');assert.equal(hinge.rotation.x,openAngle);assert.ok(device.position.equals(dock.point));}
    samples++;
  }
}
for(const fps of [8,30,60]){
  const world=new Journey();
  world.startManagement();world.setExecutiveRoster(assignments.map(a=>a.agent),[]);world.setManagementScene('prepare');
  world.get().managementDoor=true;
  const people=assignments.map(seat=>{
    const route=seatingRoute(seat);assert.deepEqual(route.at(-1),seat.approach);
    return {seat,route,distance:-1,length:route.slice(1).reduce((sum,b,i)=>sum+distance(route[i],b),0)};
  });
  for(const phase of ['prepare','depart'] as const){
    world.setManagementScene(phase);
    for(let frame=0;frame<fps*46;frame++){
      world.seconds+=1/fps;
      world.executiveCrewClock+=1/fps;
      people.forEach((p,i)=>{
        const step=walkAttendee(world,p.seat,i,p,p.route,p.length,1/fps);
        if(step&&!step.sample.done)assert.ok(executiveWalkable(step.sample.x,step.sample.z,true));
      });
      const positions=[...world.executiveWalkers.values()];
      for(let i=0;i<positions.length;i++)for(let j=i+1;j<positions.length;j++)assert.ok(distance(positions[i],positions[j])>=.57);
    }
    for(const p of people)assert.equal(p.distance,phase==='prepare'?p.length+1.8:-1,[fps,phase,p.seat.id].join(' '));
    assert.equal(world.executiveWalkers.size,0);
  }
}
console.log(JSON.stringify({physicalRoles:field.length,deskClearance:13,carryDockSamples:samples,npcs:12,arrivalsAndDeparturesAtFPS:[8,30,60]}));
