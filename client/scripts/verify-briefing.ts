import assert from 'node:assert/strict';
import {briefingSeats,departmentHeads,morningBriefing,teaPose,returned,placed} from '../src/pages/hotel-tour/briefing';
import {executiveVolumes} from '../src/pages/hotel-tour/executiveLayout';
import {contained} from '../src/pages/hotel-tour/building';

for(const day of [0,1,21000]){
  for(const minute of [0,480,539,540,570,629,630,1260,1417]){
    assert.equal(morningBriefing(day*1440+minute),minute>=540&&minute<630);
  }
}
assert.equal(new Set(briefingSeats.map(s=>s.id)).size,8);
assert.equal(new Set(departmentHeads).size,7);
const obstacles=executiveVolumes(true);
for(const speed of [1,2,3]){
  const phases=new Set<string>();
  let samples=0;
  for(let t=0;t<returned+1;t+=speed/120){
    const {x,z,phase,delivered}=teaPose(t);
    assert(Number.isFinite(x+z));
    phases.add(phase);
    assert.equal(delivered,t>=placed);
    for(const obstacle of obstacles){
      assert(!contained(x,z,obstacle.rect,.26),obstacle.id+' at '+x+','+z);
    }
    samples++;
  }
  assert.deepEqual([...phases],['outbound','serve','return','station']);
  console.log(speed+'x',samples,'collision checks passed',Array.from(phases));
}
