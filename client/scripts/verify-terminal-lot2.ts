import assert from 'node:assert/strict';
import {BufferGeometry,Group,Mesh,Plane} from 'three';
import {harbour} from '../src/pages/hotel-tour/landmarks/harbour';
import {busDepot} from '../src/pages/hotel-tour/landmarks/busDepot';
import {railway,express} from '../src/pages/hotel-tour/landmarks/rail';
import {skySpa} from '../src/pages/hotel-tour/landmarks/skySpa';
import {airport} from '../src/pages/hotel-tour/landmarks/airport';
import {market} from '../src/pages/hotel-tour/landmarks/market';
import {hospital} from '../src/pages/hotel-tour/landmarks/hospital';
import {police} from '../src/pages/hotel-tour/landmarks/police';
import {mountDrawing} from '../src/pages/hotel-tour/landmarks/Landmark';
import {timetable} from '../src/pages/hotel-tour/timetable';
import {cityCameras,sectionCameras,hubs} from '../src/pages/hotel-tour/transit';

const plans=[harbour,busDepot,railway,skySpa],scene=new Group();
const all=[...plans,airport,market,hospital,police].map(d=>d(true));
for(const key of ['facadeStyle','roofProfile','floorPalette','columnGrid','circulationType','lightingMood'] as const){
 assert.equal(new Set(all.map(d=>JSON.stringify(d.profile[key]))).size,8,key);
}
assert.deepEqual(Object.keys(cityCameras).sort(),[
 'airport','coach','hospital','land','marina','market','panorama','plant','police','rail','roads'
]);
assert([...cityCameras.land.eye,...cityCameras.land.aim,...cityCameras.plant.eye,...sectionCameras.plant.aim].every(Number.isFinite));
assert.deepEqual(hubs,['airport','marina','coach']);
for(const name of ['marina','coach','rail'] as const){
 const prev=timetable(name,545);
 assert.deepEqual(timetable(name,545+18).rows[0],{...prev.rows[1],status:prev.rows[0].status});
 assert.deepEqual(timetable(name,545),prev);
 assert([...sectionCameras[name].eye,...sectionCameras[name].aim].every(Number.isFinite));
}
const dispose=BufferGeometry.prototype.dispose;
let sources=0,expected=0,allocated=0,released=0;
try{
 BufferGeometry.prototype.dispose=function(){
  if(!this.hasAttribute('color')){
   assert.deepEqual(Object.keys(this.attributes).sort(),['normal','position','uv']);
   sources++;
  }
  dispose.call(this);
 };
 for(let loop=0;loop<10;loop++)for(const make of [...plans,express]){
  const drawing=make(loop%2===0);
  const parts=[...drawing.parts.values()].flat();
  if(make!==express){
   assert(drawing.profile.floors.length>=2);
   assert(parts.some(p=>p.at[2]>drawing.cutZ),make.name);
   for(const color of drawing.profile.floorPalette)assert(parts.some(p=>p.color===color));
   const deck=make===skySpa?3.94:make===railway?5.42:4.46;
   for(const above of [true,false]){
    const fixtures=parts.filter(p=>(p.at[1]>deck)===above && p.at[2]<drawing.cutZ);
    assert(fixtures.length>20,make.name);
   }
   assert(parts.some(p=>p.at[2]<drawing.cutZ));
  }
  for(const item of parts){
   assert([...item.at,...item.size,...item.rotation].every(Number.isFinite));
   assert(item.size.every(v=>v>0));
  }
  expected+=parts.length;
  const plane=loop%3?new Plane():undefined;
  const cleanup=mountDrawing(scene,drawing,plane);
  assert.equal(sources,expected);
  assert(scene.children.length<=3&&scene.children.length>0);
  if(!loop)console.log(make.name,parts.length,'parts ->',scene.children.length,'batches');
  for(const mesh of scene.children){
   assert(mesh instanceof Mesh);
   const {geometry:g,material:m}=mesh;
   assert.equal(m.clippingPlanes?.[0],plane);
   assert(Number.isFinite(g.boundingSphere?.radius));
   for(const attr of Object.values(g.attributes) as BufferGeometry['attributes'][string][]){
    assert.equal(attr.count,g.attributes.position.count);
    assert(attr.array.every(Number.isFinite));
   }
   assert(g.index.array.every((i:number)=>i<g.attributes.position.count));
   allocated+=2;
   g.addEventListener('dispose',()=>released++);
   m.addEventListener('dispose',()=>released++);
  }
  cleanup();cleanup();
  assert.equal(scene.children.length,0);assert.equal(released,allocated);
 }
}finally{BufferGeometry.prototype.dispose=dispose;}
console.log('50 cycles', {sources,expected,allocated,released});
