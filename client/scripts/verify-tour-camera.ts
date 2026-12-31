import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {SITE_SCALE} from '../src/pages/hotel-tour/building';
import {WORLD_BOUNDS} from '../src/pages/hotel-tour/transit';
import {TourMotion,fitCity,tourLens} from '../src/pages/hotel-tour/tourCamera';

for(const [width,height,rail] of [[1438,688,160],[1918,908,160],[1024,768,138],[390,650,64]]){
 const aspect=width/height;
 const camera=new PerspectiveCamera(tourLens.fov,aspect,.08,tourLens.far);
 const target=new Vector3();
 fitCity(camera.position,target,aspect,rail/width);
 assert(camera.position.distanceTo(target)<tourLens.maxDistance);
 for(const p of [target,camera.position]){p.x*=SITE_SCALE;p.z*=SITE_SCALE;}
 camera.lookAt(target);
 camera.updateMatrixWorld();
 const {west,east,north,south}=WORLD_BOUNDS;
 const edges=[];
 for(const x of [west,east])for(const z of [north,south]){
   const point=new Vector3(x*SITE_SCALE,0,z*SITE_SCALE);
   assert(point.distanceTo(camera.position)<tourLens.fogStart);
   point.project(camera);
   assert(point.x>2*rail/width-1&&point.x<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1,point.toArray().join(','));
   edges.push([point.x,point.y].map(n=>Number(n.toFixed(3))));
 }
 console.log(width,height,'projected perimeter',edges);
}
function move(fps:number,boost=false){
 const input=new TourMotion(),eye=new Vector3(30,14,0),target=new Vector3(0,2,0);
 input.press('w',boost,false);
 for(let i=0;i<fps;i++)input.move(eye,target,1/fps);
 assert(target.x<0&&target.z===0&&target.y===2);
 input.release('w');
 assert(!input.move(eye,target,.1));
 input.press('e',false,false);input.clear();
 input.press('e',false,true);
 assert(!input.move(eye,target,.1));
 return -target.x;
}
const distances=[15,30,60,120].map(f=>move(f));
assert(Math.max(...distances)-Math.min(...distances)<1e-6);
assert(Math.abs(move(60,true)/move(60)-2.8)<1e-6);
const m=new TourMotion(),eye=new Vector3(0,120,40),target=new Vector3(0,1,0);
m.press('q',false,false);
for(let i=0;i<1800;i++){m.move(eye,target,1/60);m.constrain(eye,target);}
assert(eye.y>=1&&eye.y<2&&target.y>=.8);
target.set(-2000,1000,900);
m.constrain(eye,target);
assert.equal(target.x,WORLD_BOUNDS.west-24);
assert.equal(target.z,WORLD_BOUNDS.south+24);
console.log('PASS: real-time movement at 15/30/60/120 fps',distances,'Shift 2.8x, ground clamp, bounds, repeat guard');
