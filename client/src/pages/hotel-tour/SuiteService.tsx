import {useEffect,useMemo,useRef,useState} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Raycaster,Vector2,type Mesh,type Group} from 'three';
import type {Journey,Snapshot} from './journey';
import {canDial,type Dispatch,type Order} from './roomCalls';
import {Chibi,SoftBox as Box,Tube} from './Shapes';

export function Handset({world,state}:{world:Journey;state:Snapshot}){
 const [over,hover]=useState(false);
 const active=canDial(state),gold=over&&active?'#ffdf77':'#bd9956';
 // The follow camera can see through the open entrance but the corridor
 // still has a transparent door hotspot between the camera and the phone.
 // Resolve only the handset first, using the last rendered site matrix.
 const canvas=useThree(s=>s.gl.domElement),camera=useThree(s=>s.camera);
 const hit=useRef<Mesh>(null);
 const ray=useMemo(()=>new Raycaster(),[]),pointer=useMemo(()=>new Vector2(),[]);
 useEffect(()=>{
   if(!active)return;
   const contains=(e:MouseEvent)=>{
     if(!hit.current)return false;
     const r=canvas.getBoundingClientRect();
     if(!r.width||!r.height)return false;
     pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
     ray.setFromCamera(pointer,camera);
     return ray.intersectObject(hit.current,false).length>0;
   };
   const move=(e:PointerEvent)=>{
     const on=!e.buttons&&contains(e);
     hover(on);
     if(on){canvas.style.cursor='pointer';e.stopPropagation()}
     else if(canvas.style.cursor==='pointer')canvas.style.cursor='';
   };
   const leave=()=>{hover(false);canvas.style.cursor=''};
   const click=(e:MouseEvent)=>{
     if(e.button!==0||canvas.dataset.cameraDrag==='true'||!contains(e))return;
     e.preventDefault();e.stopImmediatePropagation();leave();world.dial();
   };
   canvas.addEventListener('click',click,true);
   canvas.addEventListener('pointermove',move,true);
   canvas.addEventListener('pointerleave',leave);
   return ()=>{
     canvas.removeEventListener('click',click,true);
     canvas.removeEventListener('pointermove',move,true);
     canvas.removeEventListener('pointerleave',leave);
     canvas.style.cursor='';
   };
 },[active,canvas,camera,ray,pointer,world]);
 return <group name="bedside-phone" position={[0,.706,0]} rotation={[0,-.24,0]}>
   <Box at={[0,.045,0]} size={[.46,.09,.33]} color="#13253c"/>
   <Box at={[0,.094,0]} size={[.45,.014,.32]} color={gold}/>
   <Box at={[-.136,.145,0]} size={[.106,.078,.32]} color="#182335"/>
   {[-1,1].map(n=><Box key={n} at={[-.136,.138,n*.13]} size={[.135,.09,.09]} color="#111c30"/>)}
   <Box at={[.077,.11,-.106]} size={[.194,.019,.05]} color="#5eaba1"/>
   {Array.from({length:12},(_,i)=><Box key={i} at={[.013+.062*(i%3),.11,-.055+.054*Math.floor(i/3)]} size={[.05,.021,.036]} color="#192535"/>)}
   {active&&<mesh ref={hit} position={[0,.13,0]}><boxGeometry args={[.64,.31,.52]}/><meshBasicMaterial transparent depthWrite={false} color="#ffe799" opacity={over?.21:0}/></mesh>}
 </group>
}
function Tray({order}:{order:Extract<Order,{kind:'meal'}>}){
 return <group name="dining-tray">
  <Box at={[0,.023,0]} size={[.68,.046,.4]} color="#b88b48"/>
  {order.tea&&<group name="afternoon-tea"><Tube at={[-.11,.166,0]} size={[.21,.07,.21]} color="#ffebbf"/>
   <Tube at={[-.11,.208,0]} size={[.16,.018,.16]} color="#ab4047"/>
   <Tube at={[.202,.275,0]} size={[.16,.022,.16]} color="#fce6bc"/>
   <Tube at={[.202,.3,0]} size={[.05,.04,.05]} color="#be9034"/></group>}
  {order.food&&<><Tube at={[-.11,.082,0]} size={[.32,.071,.32]} color="#fff4da"/>
   <Tube at={[-.11,.124,0]} size={[.25,.02,.25]} color={order.food==='Trái cây'?'#c83e35':'#de993d'}/></>}
  {order.drink&&<Tube at={[.202,.157,0]} size={[.14,.22,.14]} color={order.drink==='Nước cam'?'#ffac20':order.drink==='Trà sen'?'#a0b56c':'#864327'}/>}
 </group>
}
export function Attendant({world,job}:{world:Journey;job:Dispatch}){
 const person=useRef<Group>(null),tool=useRef<Group>(null);
 const cleaning=job.kind==='clean',working=job.phase===2;
 useFrame(()=>{
   const actor=person.current;if(!actor)return;
   const t=world.serviceClock-job.start;
   const u=Math.max(0,Math.min(1,(t-2)/5,(17-t)/5));
   actor.position.set(-2.05+.36*u,.02,1.63-2.72*u);
   actor.rotation.y=working?-1.8:job.phase===3?0:Math.PI;
   if(tool.current&&working){
     if(cleaning)tool.current.rotation.z=Math.sin(t*5)*.37;
     else {
       const drop=Math.min(1,Math.max(0,(t-10)/2));
       tool.current.position.set(0,.94-.46*drop,.47+.48*drop);
     }
   }
 });
 return <group name={'room-service-'+job.room} ref={person}>
   <Chibi role={cleaning?'house':'attendant'} motion={()=>!working} gesture={()=>cleaning?'mix':'carry'}/>
   {cleaning?<group ref={tool} position={[.38,.94,.32]}>
    <Box at={[0,-.26,0]} size={[.044,1.29,.044]} color="#99723b"/>
    <Box at={[0,-.87,0]} size={[.47,.082,.19]} color="#328887"/>
   </group>:job.phase<3&&<group ref={tool} position={[0,.94,.47]}><Tray order={job}/></group>}
 </group>
}
export function SuiteService({world,state}:{world:Journey;state:Snapshot}){
 const job=state.dispatch;
 return <>
   {job&&job.room===state.suiteId&&job.phase>0&&job.phase<4&&<Attendant world={world} job={job}/>}
   {state.tray&&<group position={[-2.62,.485,-1.31]}><Tray order={state.tray}/></group>}
 </>
}
