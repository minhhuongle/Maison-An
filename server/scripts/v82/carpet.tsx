// Browser-only QA. Journey.step computes both movement and contact with the second actor.
import {createRoot} from 'react-dom/client';
import {useRef} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import {Vector3} from 'three';
import {Chibi} from './Shapes';
import {ArrivalDoor,Landing,Lobby} from './BuildingInterior';
import {Journey} from './journey';
import {level} from './building';
const j=new Journey(), y=level(1).elevation;
Object.assign(j.get(),{stage:'lobby',floor:1,bell:true});
j.actor.at=[-2.7,3.9];j.bellboy.at=[0,2.3];
j.actor.heading=Math.atan2(5.4,-3.2);
const samples=window.samples=[];
let t=0;
function Sample(){
 const actor=useRef(),other=useRef();
 useFrame(({camera},dt)=>{
   const d=Math.min(dt,.045); t+=d;
   if(t>5.7)j.step([0,4.1],d,1.45,j.bellboy);
   if(t>1.8)j.step([2.7,.7],d,t<5.7?.92:1.32);
   const [x,z]=j.actor.at;
   actor.current.position.set(x,y,z);
   actor.current.rotation.y=j.actor.heading;
   other.current.position.set(j.bellboy.at[0],y,j.bellboy.at[1]);
   if(t<1.8){
     camera.position.set(-3.5,1.52,-1.67);camera.lookAt(0,.94,4.3);
   }else if(t<3.5){
     camera.position.set(.3,1.37,5.64);camera.lookAt(-.6,.84,2.21);
   }else{
     camera.position.set(x+1.39,.62,z+2.32);camera.lookAt(x,.86,z);
   }
   window.t=t;
 },-1);
 useFrame(()=>{
   const feet=[];
   const a=actor.current;
   for(const s of ['left','right']){
    const o=a.getObjectByName(s+'-foot');
    for(const dz of [-.104,.232])feet.push(...o.localToWorld(new Vector3(0,-.072,dz)).toArray());
   }
   samples.push([t,...j.actor.at,j.actor.speed,...j.bellboy.at,...feet]);
 });
 return <>
 <Landing floor={1}/><group position={[0,y,0]}><Lobby/></group><ArrivalDoor open={false}/>
 <group ref={actor} scale={.84}><Chibi role="bell" motion={()=>t>1.8}/></group>
 <group ref={other} scale={.84}><Chibi role="guest" motion={()=>j.bellboy.speed>0}/></group>
 </>;
}
createRoot(document.getElementById('root')).render(<Canvas camera={{fov:45,near:.04}}><color attach="background" args={['#f6ebd2']}/><ambientLight intensity={1.68}/><directionalLight position={[2,5,4]} intensity={2}/><Sample/></Canvas>);
