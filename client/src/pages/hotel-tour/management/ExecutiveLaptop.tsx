import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, CylinderGeometry, MeshStandardMaterial, SRGBColorSpace, type Group } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Seat } from '../executiveLayout';
import { closedAngle, executiveDeckDepth, executiveDeckWidth, gmLaptopScale, openAngle, placeLaptop, workstation, type LaptopPhase } from './laptopMotion';

// Original procedural metalwork. Meshes and print textures are shared across all seats.
const silver=new MeshStandardMaterial({color:'#cdcfce',metalness:.51,roughness:.34});
const rim=new MeshStandardMaterial({color:'#333f50',metalness:.44,roughness:.4});
const deck=new RoundedBoxGeometry(executiveDeckWidth,.015,executiveDeckDepth,2,.006);
const lid=new RoundedBoxGeometry(executiveDeckWidth,.212,.012,2,.005);
const pivot=new CylinderGeometry(.008,.008,.274,8).rotateZ(Math.PI/2);
function paint(kind:'keys'|'cover'|'display') {
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=320;
  const ctx=canvas.getContext('2d')!;
  if(kind==='keys'){
    ctx.fillStyle='#263040';
    for(let row=0;row<6;row++)for(let col=0;col<14;col++){
      if(row===5&&col>3&&col<10)continue;
      ctx.beginPath();
      ctx.roundRect(5+col*36,7+row*28,row===5&&col===3?248:32,row===0?20:24,4);ctx.fill();
    }
    ctx.strokeStyle='#6e747e';ctx.lineWidth=2;
    ctx.beginPath();ctx.roundRect(150,185,212,124,10);ctx.stroke();
  }else{
    if(kind==='display'){
      const satin=ctx.createLinearGradient(0,0,512,320);
      satin.addColorStop(0,'#0F172A');satin.addColorStop(1,'#34475a');
      ctx.fillStyle=satin;ctx.fillRect(0,0,512,320);
      ctx.strokeStyle='#c9a15c';ctx.strokeRect(21,20,470,280);
    }
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 51px Georgia';
    ctx.fillStyle=kind==='display'?'#FAF6F0':'#263040';
    ctx.fillText('L U X O R A',256,160);
    ctx.fillStyle='#B8860B';ctx.fillRect(212,216,88,4);
  }
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;
  return texture;
}
function createPrints(){return {keys:paint('keys'),display:paint('display'),cover:paint('cover')};}
const LaptopPrints=createContext<ReturnType<typeof createPrints>|null>(null);
export function LaptopFinish({children}:{children:ReactNode}){
  const prints=useMemo(createPrints,[]);
  useEffect(()=>()=>Object.values(prints).forEach(item=>item.dispose()),[prints]);
  return <LaptopPrints.Provider value={prints}>{children}</LaptopPrints.Provider>;
}

export type LaptopTracker=Map<string,LaptopPhase>;
export function ExecutiveLaptop({actor,placement,seat,tracker,children}:{
  actor?:RefObject<Group|null>;placement?:RefObject<number>;seat?:Seat;tracker?:LaptopTracker;children?:ReactNode;
}) {
  const device=useRef<Group>(null),hinge=useRef<Group>(null);
  const prints=useContext(LaptopPrints);
  const dock=useMemo(()=>seat?workstation(seat):undefined,[seat]);
  const id=seat?.agent;
  useEffect(()=>()=>{if(id)tracker?.delete(id);},[id,tracker]);
  useFrame(()=>{
    const root=device.current,carrier=actor?.current;
    if(!root||!actor||!hinge.current)return;
    root.visible=!!carrier?.visible;
    if(!carrier?.visible){if(id)tracker?.delete(id);return;}
    const hand=placement?.current===1?carrier:carrier.getObjectByName('right-hand') as Group|undefined;
    if(!hand){root.visible=false;return;}
    const phase=placeLaptop(root,hinge.current,carrier,hand,dock,placement?.current??0);
    if(id)tracker?.set(id,phase);
  });
  return <group ref={device} name={'Maison An-laptop-'+(id??(seat?'GM':'lift'))}
    position={actor?undefined:dock?.point} quaternion={actor?undefined:dock?.rotation}
    visible={!actor} scale={actor?1:gmLaptopScale}>
    <mesh position={[0,.0075,0]} geometry={deck} material={silver} dispose={null}/>
    <mesh position={[0,.019,-.099]} geometry={pivot} material={rim} dispose={null}/>
    {prints&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,.0158,.007]}>
      <planeGeometry args={[.306,.186]}/><meshBasicMaterial map={prints.keys} transparent toneMapped={false}/>
    </mesh>}
    <group ref={hinge} position={[0,.025,-.102]} rotation={[actor?closedAngle:openAngle,0,0]}>
      <mesh position={[0,.106,0]} geometry={lid} material={silver} dispose={null}/>
      {prints&&<>
        <mesh position={[0,.106,-.0064]} rotation={[0,Math.PI,0]}>
          <planeGeometry args={[.17,.107]}/><meshBasicMaterial map={prints.cover} transparent toneMapped={false}/>
        </mesh>
        <mesh position={[0,.106,.00635]}>
          <planeGeometry args={[.324,.206]}/><meshBasicMaterial color="#111a25"/>
        </mesh>
        <mesh position={[0,.107,.0067]}>
          <planeGeometry args={[.31,.189]}/>{children??<meshBasicMaterial map={prints.display} toneMapped={false}/>}
        </mesh>
      </>}
    </group>
  </group>;
}
