import assert from 'node:assert/strict';
import {WeatherDirector} from '../src/pages/hotel-tour/weather';
import {layout} from '../src/pages/hotel-tour/management/simulation/cadastre';
import {Journey} from '../src/pages/hotel-tour/journey';
const plots=layout();
for(const season of ['Xuân','Hạ','Thu','Đông'] as const){
  for(const speed of [1,2,3]){
    const w=new WeatherDirector();
    w.change(season);
    function tick(minute:number,n=1){for(let i=0;i<n;i++)w.step(1/60,speed,minute,plots);}
    tick(479,60);
    assert.ok(!w.onDuty&&w.lanes.every(r=>!r.working&&!r.distance));
    tick(480);
    assert.ok(w.onDuty&&w.lanes.every(r=>r.working&&r.distance>0));
    const frozen=w.seconds;
    w.step(1,0,480,plots);
    assert.equal(w.seconds,frozen);
    assert.ok(Math.abs(frozen-61*speed/60)<1e-5);
    let lo=1,hi=0,medium=false,wind=0,calm=false;
    for(let i=0;i<2600;i++){
      tick(720);
      lo=Math.min(lo,w.snow);hi=Math.max(hi,w.snow);medium||=w.snow===.52;
      wind=Math.max(wind,w.gust);calm||=w.gust===0;
    }
    if(season==='Đông')assert.ok(!lo&&hi===1&&medium&&w.cover>0&&w.lanes.length===4+plots.length);
    if(season==='Thu')assert.ok(wind>1&&calm&&w.lanes.every(r=>r.endX===-5.9&&r.endZ===15.15));
    if(season==='Xuân')assert.ok(w.lanes.every(r=>r.pruned>0));
    if(season==='Hạ')assert.ok(w.sunlight>.85&&w.lanes.every(r=>r.watered>0));
    else assert.ok(w.lanes.every(r=>r.cleared>0&&r.pile>0));
    tick(1079,45);
    const work=w.lanes.map(r=>[r.cleared,r.watered,r.pruned]);
    tick(1080);
    assert.ok(!w.onDuty&&w.lanes.every(r=>!r.working&&!r.trim));
    tick(1081);
    assert.ok(w.lanes.every(r=>!r.distance&&!r.returning));
    assert.deepEqual(w.lanes.map(r=>[r.cleared,r.watered,r.pruned]),work);
    if(season==='Đông'){
      const cover=w.cover;w.change('Xuân');tick(1081);
      assert.ok(w.cover>0&&w.cover<cover);
      tick(1081,480);assert.equal(w.cover,0);
    }
    tick(1440+479);assert.equal(w.onDuty,false);tick(1440+480);assert.equal(w.onDuty,true);
    console.log(season,speed+'x','07:59 idle → 08:00 work → 18:00 stop → 18:01 home; work totals',work[0]);
  }
}
const world=new Journey();
world.season='Đông';
for(const reset of [()=>world.reset(),()=>world.rewindOperations(),()=>world.dispose()]){
  world.weather.step(.1,2,480,plots);
  reset();
  assert.deepEqual([world.weather.seconds,world.weather.onDuty,world.weather.lanes.length,world.weather.cover],[0,false,0,0]);
}
console.log('Weather, shift, thaw, rewind and dispose OK');
