import {useLayoutEffect,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {BoxGeometry,Color,CylinderGeometry,Group,InstancedMesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,Plane,SphereGeometry,Vector3} from 'three';
import {SITE_SCALE} from '../building';
import {mountMerged} from './merged';
import type {Design} from './draw';

// Instancing keeps position/normal/uv intact, with tint in instanceColor.
// The only allocations are owned by this mounted drawing, never by a clock tick.
export function mountDrawing(node:Group,drawing:ReturnType<Design>,plane?:Plane){
  if(drawing.merged)return mountMerged(node,drawing,plane);
  const pose=new Object3D(),color=new Color();
  const batches:InstancedMesh[]=[];
  for(const [shape,parts] of drawing.parts){
   const geometry=shape==='round'?new CylinderGeometry(.5,.5,1,16):shape==='ball'?new SphereGeometry(.5,10,6):new BoxGeometry();
   const material=shape==='light'?new MeshBasicMaterial({toneMapped:false}):
    new MeshStandardMaterial(shape==='glass'?{transparent:true,opacity:.35,depthWrite:false,roughness:.16,metalness:.33}:{roughness:.68});
   if(plane)material.clippingPlanes=[plane];
   const mesh=new InstancedMesh(geometry,material,parts.length);
   mesh.name=drawing.profile.facadeStyle+' / '+shape;
   parts.forEach(({at,size,rotation,color:tint},i)=>{
    pose.position.set(...at);pose.rotation.set(...rotation);pose.scale.set(...size);pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,color.set(tint));
   });
   mesh.computeBoundingSphere();
   node.add(mesh);batches.push(mesh);
  }
  return ()=>{
   for(const mesh of batches){
    node.remove(mesh);mesh.dispose();mesh.geometry.dispose();
    if(!Array.isArray(mesh.material))mesh.material.dispose();
   }
  };
}

export function Landmark({design,detail,cut}:{design:Design;detail:boolean;cut:boolean}){
 const group=useRef<Group>(null);
 const section=useRef<{plane:Plane;z:number;span:number} | null>(null);
 useLayoutEffect(()=>{
  const node=group.current!,drawing=design(detail);
  const plane=new Plane(new Vector3(0,0,-1),drawing.cutZ);
  section.current=cut?{plane,z:drawing.cutZ,span:drawing.span}:null;
  const dispose=mountDrawing(node,drawing,cut?plane:undefined);
  return ()=>{section.current=null;dispose();};
 },[design,detail,cut]);
 const eye=useRef(new Vector3());
 useFrame(({camera})=>{
  const c=section.current,node=group.current;
  if(!c||!node)return;
  // CameraRig is in plan space until Site renders. Derive the cut from the
  // local view direction, never write to the camera or its OrbitControls.
  const v=eye.current.copy(camera.position);
  v.x*=SITE_SCALE;v.z*=SITE_SCALE;node.worldToLocal(v);
  const angle=Math.abs(Math.atan2(v.x,v.z));
  const reveal=Math.max(0,Math.min(1,(angle-.27)/.38));
  c.plane.setComponents(0,0,-1,c.z+(c.span-c.z)*reveal).applyMatrix4(node.matrixWorld);
 });
 return <group ref={group} name={cut?'local-section':'landmark'} dispose={null}/>;
}
