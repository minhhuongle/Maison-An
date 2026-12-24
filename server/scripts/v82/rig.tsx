// Isolated instrumented viewport, never included by either client build.
import {createRoot} from 'react-dom/client';
import {Canvas,useFrame} from '@react-three/fiber';
import {useRef} from 'react';
import {Vector3} from 'three';
import {Chibi,SoftBox} from './Shapes';
const root=document.getElementById('root');
const el=document.querySelector('label');
const labels=['Thấp','Tự động','Cao'];
let sec=0;
window.samples=[];
function Sample(){
 const actor=useRef();
 useFrame(({camera,gl},dt)=>{
  if(!actor.current)return;
  sec+=Math.min(.06,dt);
  const frame=Math.min(2,Math.floor(sec/1.6));
  const t=Math.max(0,sec-4.8), d=Math.min(t,2)*.85+Math.min(2,Math.max(0,t-2))*1.56+Math.max(0,t-5)*1.15;
  const phase=t<6?0:t<7?Math.PI/2:-Math.PI/2;
  const a=actor.current;
  a.position.z=Math.min(5.97,d);a.position.x=d>5.97?1.15-Math.abs(d-7.12):0;
  a.rotation.y=phase;
  camera.position.set(...(t>0?[4.75,1.06,0]:[[0,1.06,4.75],[4.75,1.06,0],[0,1.06,-4.75]][frame]));
  camera.position.add(a.position);camera.lookAt(a.position.x,.81,a.position.z);
  el.textContent='AURELIA   /   0'+(frame+1)+'    ·    '+(t>0?(t>4&&t<5?'Dừng':t>6?'Đổi hướng':t>2?'1,56':'0,85')+'    ·    '+t.toFixed(2)+' s':['Chính diện','Ngang','Sau'][frame]);
  window.ready=sec;
 },-1);
 const points=useRef([]);
 useFrame(()=>{
  const a=actor.current;if(!a)return;
  const feet=[];
  for(const [i,side] of ['left','right'].entries()){
   const obj=a.getObjectByName(side+'-foot');
   if(!obj)return;
   for(const [j,offset] of [-.104,.232].entries()){
    const p=obj.localToWorld(new Vector3(0,-.072,offset));
    points.current[i*2+j].position.copy(p);
    feet.push(...p.toArray());
   }
  }
  window.samples.push([sec,a.position.x,a.position.z,...feet]);
 });
 return <>
  <group ref={actor} scale={.84}><Chibi role="bell" motion={()=>sec>=4.8}/></group>
  {[0,1,2,3].map(i=><mesh key={i} ref={e=>points.current[i]=e}><sphereGeometry args={[.016]}/><meshBasicMaterial color={i<2?'#ff3e64':'#18c4e5'}/></mesh>)}
  <SoftBox at={[-1.86,1.09,-.61]} size={[1.16,2.18,.12]} color="#805638"/>
  <SoftBox at={[-1.86,1.13,-.53]} size={[.96,1.98,.06]} color="#49332b"/>
  <SoftBox at={[1.61,.26,-.61]} size={[.56,.52,.54]} color="#475967"/>
  <SoftBox at={[1.61,.68,-.83]} size={[.55,.34,.11]} color="#475967"/>
  <SoftBox at={[2.74,.44,-.61]} size={[1.32,.88,.84]} color="#976844"/>
  <SoftBox at={[2.74,.89,-.61]} size={[1.35,.05,.89]} color="#e1c996"/>
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.004,0]}><planeGeometry args={[80,80]}/><meshStandardMaterial color="#eadbc3"/></mesh>
  {Array.from({length:11},(_,i)=><SoftBox key={i} at={[0,-.001,i]} size={[9,.002,.012]} color="#b4976a"/>)}
 </>;
}
createRoot(root).render(<Canvas camera={{fov:25}}><color attach="background" args={['#efe8dc']}/><ambientLight intensity={1.68}/><directionalLight position={[2,5,4]} intensity={2}/><Sample/></Canvas>);
