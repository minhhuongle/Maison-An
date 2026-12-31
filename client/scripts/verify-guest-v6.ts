import {paidVisit} from './paid-journey';
import assert from 'node:assert/strict';
import {Journey,spots,teaChoices,pastryChoices,drinks} from '../src/pages/hotel-tour/journey';
const w=new Journey();
function until(label:string,done:()=>boolean){
  for(let i=0;i<1800;i++){if(done())return;w.update(1/30);}
  throw Error(label+' '+JSON.stringify({at:w.actor.at,s:w.get()}));
}
function reception(){
  w.reset();w.interact('entry');w.interact('doors');until('door',()=>w.get().panel==='doorman');w.closePanel();
  until('lobby',()=>w.get().stage==='lobby');
  w.interact('desk');until('desk',()=>w.get().panel==='reception');
}
function board(){
  w.closePanel();w.interact('lift-call');until('lift',()=>w.get().lift.phase==='ready');
}
reception();w.chooseScenario('walk-in');assert.equal(w.confirm(2),false);paidVisit(w,'405');board();
w.interact('lift-2');until('room',()=>w.get().stage==='corridor');
assert.equal(w.get().assigned,2);
w.interact('locker');until('enter',()=>w.get().stage==='suite');
w.interact('bathdoor');until('bath access',()=>!!w.get().fixtures.bathdoor);
assert.ok(['bed','wardrobe','shower','sofa'].every(action=>spots(w.get()).some(s=>s.id===action)));
assert.equal(spots(w.get()).some(s=>s.id==='facing-lock'),false);
w.interact('facing-lock');assert.equal(w.facingDoor.phase,'CLOSED');
console.log('PASS walk-in, assigned room, protected opposite door');
for(const service of ['pool','tea','both'] as const){
  reception();w.chooseScenario('day');
  w.issueDayPass(service,8,'00:00');assert.equal(w.get().dayPass,undefined);
  paidVisit(w,'',service);board();
  w.interact('lift-6');assert.equal(w.get().lift.phase,'ready');
  w.interact('lift-5');until('rooftop',()=>w.get().stage==='roof');
  w.closePanel();
  const has=(id:string)=>spots(w.get()).some(s=>s.id===id);
  assert.equal(has('ladder'),service!=='tea');assert.equal(has('tea-host'),service!=='pool');
  if(service==='pool'){
    assert.ok(has('lifeguard'));
    w.interact('ladder');until('swimming',()=>w.get().water);
    w.setSwimStyle('breaststroke');assert.equal(w.get().swimStyle,'breaststroke');
    w.interact('ladder');until('exit pool',()=>!w.get().water);
  }
  if(service==='tea'){
    w.sitForTea();until('tea',()=>!!w.get().teaSeated);
    w.interact('tea-menu');until('menu',()=>w.get().panel==='tea-menu');
    w.orderTea(teaChoices[0],pastryChoices[0]);until('served',()=>w.get().teaOrder?.phase==='served');
    w.tasteTea();assert.equal(w.get().pose,'tea-sip');
  }
  if(service==='both'){
    w.interact('bartender');until('bar',()=>w.get().panel==='menu');
    w.order(drinks[0]);until('drink',()=>w.get().drink?.phase==='ready');
  }
  console.log('PASS day pass',service);
}
