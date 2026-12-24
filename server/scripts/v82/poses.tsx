// Test camera only. The test runner inlines Cart and Tray directly from the production sources.
import {createRoot} from 'react-dom/client';
import {useContext,useRef,useState} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import {Vector3} from 'three';
import {Chibi,WheelDrive,SoftBox as Box,Tube,Orb} from './Shapes';
// INSERT_PROPS
const cases=[
 ['bell','BOW','Cúi chào'],['bell','WALK','Xe hành lý'],['desk','TALK','Trao thẻ'],
 ['manager','USE_COMPUTER','Bàn làm việc'],['manager','WALK','Rời bàn'],
 ['house','PUSH_CART','Xe vải'],['attendant','WALK','Khay trà'],
 ['guest','SITTING','Ngồi','casual'],['guest','LYING','Nằm','sleepwear'],
 ['guest','SWIM','Bơi','swimwear'],['guest','SHOWER','Tắm','bathrobe'],
 ['guest','CHANGE_CLOTHES','Thay đồ','formal'],
];
const label=document.querySelector('label');
const samples=window.samples=[];
let time=0;
function Inspect(){
 const [idx,set]=useState(0);
 const actor=useRef();
 const [role,state,title,outfit]=cases[idx];
 const cart=idx===1||idx===5, tray=idx===6, seated=idx===7||idx===3;
 useFrame(({camera},dt)=>{
   time+=Math.min(.06,dt);
   const k=Math.min(cases.length-1,Math.floor(time/2.35));
   if(k!==idx){set(k);return;}
   const u=time-k*2.35;
   window.clock=time;
   const g=actor.current;
   const z=cart||tray||k===4?u*.85:0;
   g.position.set(0,0,z);g.rotation.y=k===2?Math.min(0,-1.05+u):0;
   camera.position.set(3.5,1.4,z+2.95);
   camera.lookAt(0,.84,z+(cart?.34:0));
   label.textContent='AURELIA   /   '+title+'     ·     '+role;
 },-1);
 useFrame(()=>{
   if(time%2.35<.6)return;
   const g=actor.current;
   const anchors=['left-hand','right-hand','pelvis','left-foot','right-foot'].map(name=>{
     const obj=g.getObjectByName(name);
     return g.worldToLocal(obj.getWorldPosition(new Vector3())).toArray().map(x=>+x.toFixed(4));
   });
   samples.push([idx,+time.toFixed(3),...anchors]);
 });
 return <>
  <group ref={actor} scale={role==='bell'?.8:.84}>
   <Chibi key={idx} role={role} outfit={outfit} shadow={idx!==9&&idx!==8}
    animation={()=>({state,progress:Math.min(1,time%2.35),seat:seated?'desk':undefined})}
    grip={cart?'cart':undefined} gesture={()=>tray?'carry':idx===2?'card':undefined}>
    {cart&&<Cart house={idx===5}/>}
    {tray&&<group position={[0,1.016,.48]}><Tray/></group>}
   </Chibi>
  </group>
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.02,0]}><planeGeometry args={[20,20]}/><meshStandardMaterial color="#e8d6ba"/></mesh>
 </>;
}
createRoot(document.getElementById('root')).render(<Canvas camera={{fov:26}}><color attach="background" args={['#eee4d4']}/><ambientLight intensity={1.68}/><directionalLight position={[2,5,4]} intensity={2}/><Inspect/></Canvas>);
