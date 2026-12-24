import assert from 'node:assert/strict';
import { Journey, distance, routeBetween } from '../src/pages/hotel-tour/journey';
import { firBases, storyBuilding, type XY } from '../src/pages/hotel-tour/building';
import { borders, gardenBench, gardenStop, lanterns, promenade, shadeTrees } from '../src/pages/hotel-tour/gardenLayout';
import { lightingAtMinute } from '../src/pages/hotel-tour/showcaseState';

const periods = [[0,'night'],[330,'sunrise'],[480,'morning'],[720,'day'],[930,'afternoon'],[1050,'sunset'],[1200,'evening'],[1380,'night']] as const;
for(let day=-1;day<=1;day++)for(let i=0;i<1440;i++){
  assert.equal(lightingAtMinute(1440*day+i),periods.filter(([start])=>start<=i).at(-1)![1]);
}
console.log('4320 lighting minutes, including midnight and negative offsets OK');
for(const gm of [false,true]){
  const w=new Journey();
  if(gm)w.startManagement();else w.interact('entry');
  assert.deepEqual(w.actor.at,storyBuilding.arrival);
  for(const [x,z] of [...firBases.arrival,...firBases.lobby]){
    assert.equal(w.canWalk(x,z),false,'The decorated tree base must be solid');
    assert.equal(w.canWalk(0,z),true,'Keep the central aisle open');
  }
  if(gm){
    w.approachTarget('doors');
    for(let n=0;n<100&&!w.get().focus;n++)w.update(1/60);
    assert.equal(w.get().focus,'doors');
    assert.ok(distance(w.actor.at,storyBuilding.entrance.outside)<=.85);
    w.cancelWalk();
  }
  for(const side of [-1,1]){
    for(const [x,z] of [...shadeTrees,...lanterns,...borders,gardenBench])assert.equal(w.canWalk(side*x,z),false);
    for(let i=0;i<135;i++)assert.ok(w.canWalk(side*i/10,promenade));
    assert.equal(w.canWalk(side*14.3,promenade),false);
  }
  assert.equal(w.canWalk(0,17.64),false);
  for(const [from,to] of [
    [[-5,promenade],[0,7.37]], [[4.86,promenade],[0,7.37]], [[-13,16.88],[0,16.5]],
    [[13,promenade],[0,7.37]], [[0,7.37],[-13,14.54]],
  ] as [XY,XY][]){
    let checks=0;
    const route=routeBetween(from,to,([x,z])=>{checks++;return w.canWalk(x,z)});
    assert.deepEqual(route.at(-1),to);
    assert.ok(checks<5000,'Unexpected full grid search on the paved walk');
    console.log(JSON.stringify({from,to,checks}));
  }
  function arrive(target:XY){
    assert.ok(w.get().destination);
    for(let i=0;i<500 && w.get().destination;i++){
      const from=w.actor.at;
      w.update(1/30);
      assert.ok(distance(w.actor.at,from)<.12);
      assert.ok(w.canWalk(...w.actor.at));
    }
    assert.ok(distance(w.actor.at,target)<.03,JSON.stringify([target,w.actor.at]));
  }
  w.visitGarden();arrive(gardenStop);
  assert.equal(w.get().camera,gm?'pov':'exterior');
  for(const point of [[13,promenade],[-13,promenade],[-13,16.88],[0,16.5],[4.87,promenade]] as XY[]){
    w.walk(point);arrive(point);
  }
  if(gm)w.approachTarget('doors');else w.interact('doors');
  for(let n=0;n<270&&w.get().destination;n++)w.update(1/30);
  if(gm)w.interact('doors');else w.closePanel();
  for(let n=0;n<350&&w.get().stage==='arrival';n++)w.update(1/30);
  assert.equal(w.get().stage,'lobby');
  // The same paved crossing is reachable from both sides of the open door.
  assert.equal(w.canWalk(...gardenStop),true);
  assert.equal(w.canWalk(3,storyBuilding.entrance.threshold[1]),false);
  const camera=w.get().camera;
  w.walk(gardenStop);arrive(gardenStop);
  assert.equal(w.get().stage,'arrival');
  assert.equal(w.get().returnStage,'lobby');
  w.crossEntrance();arrive(storyBuilding.entrance.inside);
  assert.equal(w.get().stage,'lobby');
  assert.equal(w.get().returnStage,undefined);
  assert.equal(w.get().panel,undefined);
  assert.equal(w.get().camera,camera);
  w.crossEntrance();arrive([0,9.75]);
  w.crossEntrance();arrive(storyBuilding.entrance.inside);
  assert.equal(w.get().stage,'lobby');
  assert.equal(w.get().panel,undefined);
  if(gm)assert.equal(w.get().greeting,'done');
  w.dispose();
  console.log(gm?'Manager':'Guest','walk across garden, bench detour and lobby entry OK');
}
