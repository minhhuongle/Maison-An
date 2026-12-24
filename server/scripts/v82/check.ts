import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Workspace,key} from '../../../client/src/pages/hotel-tour/management/simulation/workspace';
import {staff,foot,travel,newGait} from '../../../client/src/pages/hotel-tour/staffGait';
import {registry} from '../../../client/src/pages/hotel-tour/management/simulation/registry';

const store=new Map<string,string>();
let full=false,writes=0,bytes=0;
const storage={key:(i:number)=>[...store.keys()][i],getItem:(k:string)=>store.get(k)??null,removeItem:(k:string)=>store.delete(k),
  setItem:(k:string,v:string)=>{if(full&&k===key)throw new Error('quota');writes++;bytes+=Buffer.byteLength(v);store.set(k,v);}} as Storage;
let w=new Workspace(storage);w.setProfile('Bối','Chị',535);
const old=JSON.stringify(w.data);
store.clear();store.set(key,old);
w=new Workspace(storage);
const twin=new Workspace(storage);
w.tick(1);
const stable=store.get(key);twin.tick(3);
assert.ok(twin.blocked&&!twin.saved&&stable===store.get(key));
full=true;w.tick(1);assert.ok(!w.saved&&stable===store.get(key));
assert.equal(new Workspace(storage).data.minute,w.data.minute-1);
full=false;w.persist();assert.ok(w.saved);
const sequence=[],cost=[],start=w.data.minute-537;
for(const at of [540,565,719,720,810,900,1020,1440+540,1440+560]){
 while(w.data.minute<start+at){
   w.tick(Math.min(start+at-w.data.minute,at<=565?1:3));
   cost.push({...w.costs});
 }
 const work=w.data.shift.work!;
 sequence.push({minute:at,id:work.tasks[0]?.id,steps:work.tasks[0]?.history.map(e=>e.step),n:work.tasks.length,size:store.get(key)?.length,events:w.data.shift.journal.length});
 assert.equal(new Set(work.tasks.map(t=>t.id)).size,work.tasks.length);
 const next=new Workspace(storage);
 assert.deepEqual(next.data.business.history,JSON.parse(JSON.stringify(w.data.business.history)));
 assert.deepEqual(next.data.shift,JSON.parse(JSON.stringify(w.data.shift)));
 w=next;
}
const sizes=[.72,.8,.84,.91].map(scale=>{
 const g=newGait();let z=0;
 for(let i=0;i<240;i++){
  if(i>0&&i<60)z+=.85/60;
  if(i>=120)z+=1.56/60;
  travel(g,0,z,0,scale,1/60);
  if(i===119)assert.equal(g.effort,0);
  for(const right of [false,true]){
   const leg=foot(g,right);
   const y=g.hip-staff.segment*(Math.cos(leg.thigh)+Math.cos(leg.knee+leg.thigh));
   assert.ok(Math.abs(y-staff.sole-leg.lift)<.0001);
  }
 }
 assert.ok(Math.abs(g.distance*scale-z)<.00001);
 const phase=g.phase;travel(g,0,z+8,Math.PI,scale,1/60);assert.equal(g.phase,phase);
 return {scale,distance:z,phase,skull:(staff.hip+.757+.558*.8)*scale,head:.742*.8*scale,shoulders:.858*scale,hip:staff.hip*scale,segment:staff.segment*scale,hand:(staff.hip+.501-.547)*scale,sole:0};
});
writeFileSync('../docs/maison-an-v8.2/evidence/check.json',JSON.stringify({sequence,cost,writes,bytes,sizes,agents:registry.length},null,1));
console.log(sequence,registry.length,writes,bytes);
