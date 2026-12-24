import {paidVisit} from './paid-journey';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { animationSample } from '../src/pages/hotel-tour/animation';
import { Journey } from '../src/pages/hotel-tour/journey';
import { interactionsOn } from '../src/pages/hotel-tour/interactions';
import { fitHotel, hotelCorners } from '../src/pages/hotel-tour/framing';
import { newOperations, operationsOptions } from '../src/pages/hotel-tour/operationsScenarios';
import { walkable } from '../src/pages/hotel-tour/building';

const world = new Journey();
const advance = (label: string, ready: () => boolean, limit = 32) => {
  for (let i = 0; i < limit * 30; i++) {
    if (ready()) return;
    world.update(1 / 30);
  }
  throw new Error(label + ' · ' + JSON.stringify({ state: world.get(), actor: world.actor, route: world.routeGuide() }));
};
world.interact('entry');
world.interact('doors');
advance('Doorman', () => world.get().panel === 'doorman');
world.closePanel();
advance('Enter lobby', () => world.get().stage === 'lobby');
world.interact('seat-lobby-west-left');
advance('Sit on lobby sofa', () => world.get().action === 'SITTING');
world.endActivity();
advance('Stand from lobby sofa', () => world.get().interaction === undefined);
world.interact('desk');
advance('Reception', () => world.get().panel === 'reception');
world.chooseScenario('reserved');
paidVisit(world,'405');
world.closePanel();
world.interact('lift-call');
advance('Enter elevator', () => world.get().stage === 'cabin' && world.get().lift.phase === 'ready');
world.interact('lift-3');
advance('Arrive at room floor', () => world.get().stage === 'corridor');
world.interact('locker');
advance('Unlock suite', () => world.get().stage === 'suite' && world.get().camera === 'follow');
world.interact('bed');
advance('Lie on the mattress', () => world.get().action === 'LYING');
const bed = interactionsOn(3).find((entry) => entry.id === 'bed')!.bed!;
assert.deepEqual([world.actor.at[0],world.actor.y,world.actor.at[1]],bed.mattress.at);
world.sleep();
assert.equal(world.get().action, 'SLEEPING');
assert.equal(animationSample(world.motion(), 1, 0).eyesClosed, true);
world.endActivity();
advance('Wake and stand', () => world.get().interaction === undefined);
world.interact('wardrobe');
advance('Open wardrobe', () => world.get().panel === 'wardrobe');
world.previewOutfit('formal');
world.confirmOutfit();
advance('Wear outfit', () => world.get().outfit === 'formal' && !world.get().interaction);
world.interact('bathdoor');
advance('Enter bathroom', () => world.get().fixtures.bathdoor === true && world.get().camera === 'pov');
world.interact('shower');
advance('Turn on shower', () => world.get().action === 'SHOWER' && world.get().fixtures.shower === true);
world.closePanel();
advance('Dry and leave shower', () => world.get().outfit === 'bathrobe' && !world.get().interaction);
world.interact('lift-call');
advance('Return to elevator', () => world.get().stage === 'cabin' && world.get().lift.phase === 'ready');
world.interact('lift-5');
advance('Arrive on the roof', () => world.get().stage === 'roof');
world.closePanel();
world.interact('ladder');
advance('Descend the pool ladder', () => world.get().water);
assert.equal(world.motion().state,'TREAD_WATER');
world.setSwimStyle('breaststroke');
world.walk([4,2.65]);
advance('Swim within the pool', () => world.motion().state === 'BREASTSTROKE');
assert.notDeepEqual(animationSample(world.motion(),.1,0).rotations.leftForearm,animationSample(world.motion(),.9,0).rotations.leftForearm);
advance('Stop and tread water', () => world.motion().state === 'TREAD_WATER');
world.setSwimStyle('float');
assert.equal(world.motion().state,'FLOAT');
world.interact('ladder');
advance('Climb the ladder and dry off', () => !world.get().water && !world.get().action);

for (const floor of [1, 2, 3, 4, 5] as const) {
  for (const anchor of interactionsOn(floor)) {
    assert.ok(anchor.approach.some(({ at }) => walkable(at[0], at[2], floor, { entrance: true, room: true, bath: true, lift: false })),
      `Floor ${floor}: no walkable approach for ${anchor.id}`);
  }
}
for (const id of ['sofa', 'seat-pool-middle', 'seat-pool-east', 'seat-cabana'] as const) {
  world.interact(id);
  advance(`Recline at ${id}`, () => world.get().interaction === id && world.get().action === 'SITTING');
}
world.endActivity();
advance('Leave the cabana', () => !world.get().interaction);

for (const floor of [2, 4] as const) {
  world.reset();
  world.interact('entry');
  world.interact('doors');
  advance('Walk-in reaches the entrance', () => world.get().panel === 'doorman');
  world.closePanel();
  advance('Walk-in enters the lobby', () => world.get().stage === 'lobby');
  world.interact('desk');
  advance('Walk-in reaches reception', () => world.get().panel === 'reception');
  world.chooseScenario('walk-in');
  assert.equal(world.confirm(floor),false);
  paidVisit(world,floor===2?'305':'505');
  world.closePanel();
  world.interact('lift-call');
  advance('Walk-in boards elevator', () => world.get().stage === 'cabin' && world.get().lift.phase === 'ready');
  world.interact(`lift-${floor}`);
  advance('Walk-in arrives at the assigned floor', () => world.get().stage === 'corridor');
  world.interact('locker');
  advance('Walk-in unlocks the assigned room', () => world.get().stage === 'suite' && world.get().camera === 'follow');
  world.interact('bed');
  advance(`Lie on floor ${floor} mattress`, () => world.get().action === 'LYING');
  const placed = interactionsOn(floor).find(({ id }) => id === 'bed')!.bed!.mattress;
  assert.deepEqual([world.actor.at[0], world.actor.y, world.actor.at[1]], placed.at);
  assert.ok(Math.abs(Math.sin((world.actor.heading - (placed.yaw ?? 0)) / 2)) < .001);
  world.endActivity();
  advance(`Leave floor ${floor} mattress`, () => !world.get().interaction);
}

for (const [w,h] of [[1920,1080],[1440,900],[1366,768],[1280,720],[768,1024],[390,844]]) {
  const camera = new PerspectiveCamera(41,w/h,.08,215);
  const aim = new Vector3();
  fitHotel(camera.position,aim,.63,.344,w/h,41);
  camera.lookAt(aim); camera.updateMatrixWorld();
  for (const corner of hotelCorners) {
    const projected = corner.clone().project(camera);
    assert.ok(Math.abs(projected.x) <= .841 && Math.abs(projected.y) <= .841, `Clipped hotel at ${w}×${h}`);
  }
}
console.log('Guest journey, joint movement, interaction anchors and six camera aspect ratios passed.');

assert.equal(new Set(operationsOptions.map(({ id }) => id)).size,12);
const scenarios = [['staff','receptionist','SC01',0], ['staff','housekeeper','SC01',0],
  ...operationsOptions.slice(1).map(({id}) => ['management','manager',id,0] as const),
  ['management','manager','SC02',1], ['management','manager','SC02',2]] as const;
const complaintOutcomes = new Set<string>();
for (const [mode, role, id, choice] of scenarios) {
  const session = newOperations(mode,role,id);
  world.startOperations(session);
  for (const [index,step] of session.scenario.steps.entries()) {
    let found = false;
    for (let i=0;i<2400;i++) {
      const state = world.get();
      if (state.panel === 'operation') { found = true; break; }
      if (i%36===0 && !state.destination && ['idle','ready'].includes(state.lift.phase)) world.goToOperation();
      world.update(1/30);
    }
    assert.ok(found, `${id} step ${index+1} ${step.station} · ${JSON.stringify({ state:world.get(), actor:world.actor })}`);
    world.runOperation(step.decisions ? choice : undefined);
    advance(`${id} completes step ${index+1}`,() => world.get().operations!.index === index+1);
  }
  assert.equal(world.get().operations?.status,'complete');
  if (session.scenario.steps.some((step) => step.decisions)) assert.ok(world.get().operations?.outcome);
  if (id === 'SC02') complaintOutcomes.add(world.get().operations!.outcome!);
  world.reset();
  assert.equal(world.get().operations,undefined);
  assert.equal(world.get().outfit,'casual');
}
assert.equal(complaintOutcomes.size,3);
console.log('All twelve scenarios, two briefing roles and three complaint outcomes passed through navigation, dialogue, decisions and reset.');
