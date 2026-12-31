import {useEffect,useState,type ReactNode} from 'react';
import {useFrame} from '@react-three/fiber';
import {AnimationMixer,Box3,Group,Mesh,SkinnedMesh,Texture,Vector3,type Material} from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
declare const __RF_MODELS__:string[];
const available=new Set(typeof __RF_MODELS__==='undefined'?[]:__RF_MODELS__);

// Each mounted batch owns one asset. Clones share geometry and textures, never skeletons.
function release(scene:Group,instances:Group,players:AnimationMixer[]){
 const textures=new Set<Texture>(),materials=new Set<Material>(),geometry=new Set<Mesh['geometry']>();
 for(const player of players){player.stopAllAction();player.uncacheRoot(player.getRoot())}
 for(const root of [instances,scene])root.traverse(node=>{
  if(node instanceof SkinnedMesh)node.skeleton.dispose();
  if(!(node instanceof Mesh))return;
  geometry.add(node.geometry);
  for(const m of Array.isArray(node.material)?node.material:[node.material])materials.add(m);
 });
 for(const m of materials){
  for(const v of Object.values(m))if(v instanceof Texture)textures.add(v);
  m.dispose();
 }
 for(const t of textures){t.dispose();t.image?.close?.()}
 for(const g of geometry)g.dispose();
}
export function SeasonModel({id,count=1,size,children,pose}:{id:string;count?:number;size:number;children:ReactNode;
 pose?:(root:Group,index:number)=>number}){
 const [batch,set]=useState<{id:string;root:Group;players:AnimationMixer[]}>();
 useEffect(()=>{
  if(!available.has(id))return;
  let stopped=false,asset:GLTF|undefined;
  const controller=new AbortController(),root=new Group(),players:AnimationMixer[]=[];
  const url=import.meta.env.BASE_URL+'models/'+id+'.glb';
  async function load(){
   const r=await fetch(url,{signal:controller.signal});
   if(!r.ok)throw Error('model unavailable');
   const bytes=await r.arrayBuffer();
   if(stopped)return;
   const {MeshoptDecoder}=await import('three/examples/jsm/libs/meshopt_decoder.module.js');
   if(stopped)return;
   const file=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes,url.slice(0,url.lastIndexOf('/')+1));
   if(stopped){release(file.scene,root,players);return}
   asset=file;
   const box=new Box3().setFromObject(file.scene),dim=box.getSize(new Vector3()),center=box.getCenter(new Vector3());
   file.scene.traverse(node=>{if(node.type.endsWith('Light')||node.type.endsWith('Camera'))node.visible=false});
   const scale=size/Math.max(dim.x,dim.y,dim.z);
   if(!Number.isFinite(scale)||scale<=0)throw Error('empty model');
   for(let i=0;i<count;i++){
    const holder=new Group(),copy=clone(file.scene);
    holder.add(copy);root.add(holder);
    copy.position.sub(center);holder.scale.setScalar(scale);
    if(file.animations.length){
     const mixer=new AnimationMixer(copy);
     players.push(mixer);
     mixer.clipAction(file.animations.find(a=>/gallop|run|fly|wave/i.test(a.name))??file.animations[0]).play();
    }
   }
   set({id,root,players});
  }
  load().catch(()=>{if(!stopped&&asset){release(asset.scene,root,players);asset=undefined}});
  return ()=>{stopped=true;controller.abort();if(asset)release(asset.scene,root,players)};
 },[id,count,size]);
 useFrame(({clock})=>{
  if(!batch||batch.id!==id)return;
  batch.root.children.forEach((child,i)=>{
   const seconds=pose?pose(child as Group,i):clock.elapsedTime;
   batch.players[i]?.setTime(seconds);
  });
 });
 if(!available.has(id)||batch?.id!==id)return <>{children}</>;
 return <primitive object={batch.root} name={id} dispose={null}/>;
}
