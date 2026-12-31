import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {Chibi} from './Shapes';
import {backDepth,pelvisHeight} from './animation';
import {careBeds,mattressTop} from './landmarks/hospital';
import type {Journey} from './journey';

function Bedside({index,world}:{index:number;world:Journey}){
 const [x,y,z]=careBeds[index],side=index===1||index===2||index===4?1:-1;
 const elapsed=useRef(index*1.73),ref=useRef<Group>(null);
 const scale=.84;
 useFrame((_,dt)=>{
  if(!ref.current||world.paused)return;
  elapsed.current+=Math.min(dt,.2)*world.visitRate;
  const beat=elapsed.current%8;
  ref.current.rotation.z=side*.13*Math.max(0,Math.sin(beat*Math.PI/4));
  ref.current.userData.action=beat<4?'check':'chart';
 });
 return <>
  <group name={'patient/'+index} scale={scale} position={[x,y+mattressTop+(backDepth-pelvisHeight)*scale,z-.13]}
   userData={{mattressY:y+mattressTop,ambient:'hospital'}}>
   <Chibi role="guest" styleId={index+1} idleSeed={index+8} shadow={false}
    playbackRate={()=>world.paused?0:world.visitRate} animation={()=>({state:'LYING',progress:1,pillowLift:.19})}/>
  </group>
  <group ref={ref} name={'clinician/'+index} rotation-y={-side*1.39} scale={.93}
    position={[x+side*1.37,y+.03,z-(index===2?.7:.35)]}>
    <Chibi role="house" idleSeed={index+16} playbackRate={()=>world.paused?0:world.visitRate}
      animation={()=>({state:elapsed.current%8<4?'SERVE_GUEST':'TAKE_NOTES'})}/>
  </group>
 </>;
}
export function HospitalCare({world}:{world:Journey}){
 return <group name="hospital/care">{careBeds.map((_,i)=><Bedside key={i} index={i} world={world}/>)}</group>;
}
