import assert from 'node:assert/strict';
import {airport} from '../src/pages/hotel-tour/landmarks/airport';
import {market} from '../src/pages/hotel-tour/landmarks/market';
import {hospital} from '../src/pages/hotel-tour/landmarks/hospital';
import {police} from '../src/pages/hotel-tour/landmarks/police';
import {lanes,vehicleAt} from '../src/pages/hotel-tour/transit';
import {admission,shopper} from '../src/pages/hotel-tour/civicPlan';

const plans=[hospital,market,police,airport].map(design=>design(true));
for(const key of ['circulationType','roofProfile','facadeStyle','lightingMood','columnGrid','floorPalette'] as const)
 assert.equal(new Set(plans.map(d=>JSON.stringify(d.profile[key]))).size,4,key);
for(const [index,d] of plans.entries()){
 const pieces=[...d.parts.values()].flat();
 assert.equal(d.profile.floors.length,index===3?4:3);
 assert(d.span>d.cutZ);
 assert(pieces.some(p=>p.at[2]>d.cutZ));
 assert(pieces.some(p=>p.at[2]<d.cutZ));
 assert(d.parts.size<=5);
 for(const p of pieces){
  assert([...p.at,...p.size,...p.rotation].every(Number.isFinite));
  assert(p.size.every(n=>n>0));
  assert.match(p.color,/^#[0-9a-f]{6}$/i);
 }
 const h=[4.2,4.38,4.21,4.74][index];
 for(let level=0;level<3;level++){
  const room=pieces.filter(p=>p.at[1]>level*h+.1&&p.at[1]<(level+1)*h&&p.at[2]<d.cutZ);
  assert(room.length>20,d.profile.floors[level]);
 }
 for(const color of d.profile.floorPalette)assert(pieces.some(p=>p.color===color));
 console.log(d.profile.facadeStyle,d.profile.floors.length,'floors',pieces.length,'instances',d.parts.size,'draw batches');
}
for(let i=0;i<=200;i++){
 const [x,z]=admission(i/200);
 assert(z>4||Math.abs(x)<1);
 for(let j=0;j<3;j++){
  const pose=shopper(i/10,j);
  assert(Number.isFinite(pose.x+pose.z+pose.heading));
 }
}
for(const t of [890,1325,1230,1325,890])for(const lane of lanes.keys())for(let i=0;i<20;i++){
 const p=vehicleAt(t,i,lane);
 assert(Number.isFinite(p.x+p.z+p.yaw));
}

import {Group,InstancedMesh,Plane} from 'three';
import {mountDrawing} from '../src/pages/hotel-tour/landmarks/Landmark';
const scene=new Group();
let allocated=0,released=0;
for(let loop=0;loop<10;loop++)for(const drawing of plans){
 const plane=new Plane();
 const cleanup=mountDrawing(scene,drawing,plane);
 assert.equal(scene.children.length,drawing.parts.size);
 for(const mesh of scene.children){
  assert(mesh instanceof InstancedMesh);
  assert.equal(mesh.material.clippingPlanes[0],plane);
  assert.deepEqual(Object.keys(mesh.geometry.attributes).sort(),['normal','position','uv']);
  assert(Number.isFinite(mesh.boundingSphere?.radius));
  allocated+=3;
  mesh.addEventListener('dispose',()=>released++);
  mesh.geometry.addEventListener('dispose',()=>released++);
  mesh.material.addEventListener('dispose',()=>released++);
 }
 cleanup();
 assert.equal(scene.children.length,0);
 assert.equal(allocated,released);
}
console.log('40 mount/unmount cycles', {allocated,released});
