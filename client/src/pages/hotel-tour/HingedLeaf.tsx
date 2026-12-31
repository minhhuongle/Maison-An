import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Vector3, type Group } from 'three';
import { useLandingLanguage } from '../../i18n/LandingLanguageContext';
import type { DoorMotor, Leaf } from './doors';
import type { Journey, Target } from './journey';

/** The collider belongs to the moving leaf, never to the fixed jamb. */
export function HingedLeaf({world,door,leaf,id,height,children,heldOpen=false}:{
  world:Journey;door:DoorMotor;heldOpen?:boolean;leaf:Leaf;id:Target;height:number;children:ReactNode;
}){
  const pivot=useRef<Group>(null), canvas=useThree(s=>s.gl.domElement);
  const [hover,setHover]=useState(false);
  const {language}=useLandingLanguage();
  const anchor=useRef(new Vector3());
  const primary=(id==='locker'||id==='mg-entry')&&leaf===door.leaves[0];
  const state=world.get();
  const enabled=!state.observation&&!state.surface&&!state.panel&&state.cinematicShot===undefined&&state.stage!=='cabin';
  const focused=enabled&&(hover||state.focus===id);
  const hint=language==='en'?(door.open?'Tap to close door':'Tap to open door'):(door.open?'Nhấn để đóng cửa':'Nhấn để mở cửa');
  useEffect(()=>{
    if(!enabled)setHover(false);
    if(hover&&enabled)canvas.style.cursor='pointer';
    return()=>{if(hover)canvas.style.cursor='';};
  },[enabled,hover,canvas]);
  useEffect(()=>()=>{if(primary){delete canvas.dataset.doorLeaf;delete canvas.dataset.doorPhase;}},[canvas,primary]);
  useFrame(({camera,size})=>{
    if(!pivot.current)return;
    pivot.current.rotation.y=heldOpen?leaf.yaw+leaf.rotation:door.angle(leaf);
    if(primary){
      const point=pivot.current.localToWorld(anchor.current.set(leaf.width*.58,height*.64,0)).project(camera);
      const visible=Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<=1;
      const pixels=visible?JSON.stringify([Math.round((point.x+1)*size.width/2),Math.round((1-point.y)*size.height/2)]):'';
      if(canvas.dataset.doorLeaf!==pixels)canvas.dataset.doorLeaf=pixels;
      if(canvas.dataset.doorPhase!==door.phase)canvas.dataset.doorPhase=door.phase;
    }
  });
  return <group position={[leaf.pivot[0],0,leaf.pivot[1]]} ref={pivot} rotation={[0,leaf.yaw,0]}>
    {children}
    {enabled&&<mesh position={[leaf.width/2,height/2,0]} scale-z={id==='mg-entry'&&door.open?.25:1}
      onPointerOver={event=>{event.stopPropagation();setHover(true);}}
      onPointerOut={()=>setHover(false)}
      onClick={event=>{
        event.stopPropagation();event.nativeEvent.preventDefault();
        if(event.delta>6||canvas.dataset.cameraDrag==='true')return;
        canvas.focus({preventScroll:true});
        world.interact(id);
      }}>
      <boxGeometry args={[leaf.width,height,.17]}/>
      <meshBasicMaterial color="#edc678" transparent opacity={focused?.17:0} depthWrite={false}/>
      {focused&&<lineSegments position={[-leaf.width/2,-height/2,0]}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array([0,0,.09,leaf.width,0,.09,leaf.width,0,.09,leaf.width,height,.09,leaf.width,height,.09,0,height,.09,0,height,.09,0,0,.09]),3]}/></bufferGeometry>
        <lineBasicMaterial color="#e6c27a" transparent opacity={.82}/>
      </lineSegments>}
    </mesh>}
    {focused&&(hover||leaf===door.leaves[0])&&<Html center pointerEvents="none" position={[leaf.width/2,height*.73,0]} zIndexRange={[25,17]}>
      <span className="sim-world-prompt" style={{pointerEvents:'none',whiteSpace:'nowrap',width:'max-content',maxWidth:'none'}}><kbd>E</kbd>{hint}</span>
    </Html>}
  </group>;
}
