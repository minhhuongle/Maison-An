// Test camera on actual OfficeScene at the tray hand-off and the staff lift.
import {createRoot} from 'react-dom/client';
import {Canvas,useFrame} from '@react-three/fiber';
import {Journey} from './journey';
import {level} from './building';
import {OfficeScene} from './OperationsScene';
import {dispatch,newWork,cabinLeg,place} from './management/simulation/officeWork';
import {useState} from 'react';
const w=new Journey();
w.startManagement();
const work=w.work=newWork(545);
const linen=dispatch('linen',545,'A38','A39'),tea=dispatch('tea',818,'A47','A31');
const label=document.querySelector('label');
const log=window.samples=[];
let time=0;
const stages=[[tea,0,3.2],[tea,1,4.0],[tea,2,1.35],[linen,3,3.1],[linen,4,2.85],[linen,5,2.6],[linen,6,3.2],[linen,7,2.8]];
function Follow(){
 const [shot,edit]=useState(0);
 const [t,step]=stages[shot];
 const floor=t.stops[step].floor;
 useFrame(({camera,scene},dt)=>{
  time+=Math.min(dt,.055);
  let u=time,k=0;
  while(k<stages.length-1&&u>stages[k][2]){u-=stages[k][2];k++}
  if(k!==shot){edit(k);return}
  const f=Math.min(1,u/stages[k][2]);
  work.trips=[t];work.cursor=t.began+step;
  t.step=step;t.fraction=f;
  const {x,z,label:title}=place(t),leg=cabinLeg(t);
  const y=leg?level(leg.from).elevation+leg.ratio*(level(leg.to).elevation-level(leg.from).elevation):level(floor).elevation;
  w.staffCabin.y=y;
  camera.position.set(x+(t===tea?-1.34:3.3),y+2.12,z+(t===tea?3.2:1.91));
  camera.lookAt(x,y+.75,z);
  label.textContent=t.actor+'  ·  '+title;
  const counts=[];
  scene.traverse(o=>{if(o.isInstancedMesh)counts.push(o.count)});
  if(!log.length||time-log.at(-1)[0]>.11)log.push([time,t.actor,x,y,z,step,...counts]);
  window.elapsed=time;
 },-1);
 return <group position={[0,level(floor).elevation,0]}>
   <OfficeScene world={w} floor={floor} view={{floor,person:t.actor,labels:false}}/>
 </group>;
}
createRoot(document.getElementById('root')).render(<Canvas camera={{fov:38}}><color attach="background" args={['#f5eddf']}/><ambientLight intensity={1.8}/><directionalLight position={[2,5,4]} intensity={2}/><Follow/></Canvas>);
