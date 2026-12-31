import {BoxGeometry,BufferAttribute,BufferGeometry,Color,CylinderGeometry,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,Plane,SphereGeometry} from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Drawing} from './draw';

// Per-site ownership: one draw and one shared material per surface, never
// share a clipping plane or mutable material with an adjacent landmark.
export function mountMerged(node:Group,drawing:Drawing,plane?:Plane){
 const batches:Mesh<BufferGeometry,MeshBasicMaterial|MeshStandardMaterial>[]=[];
 const pose=new Object3D(),tint=new Color();
 const release=()=>{
  for(const mesh of batches.splice(0)){
   node.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();
  }
 };
 try{
  for(const surface of ['opaque','light','glass'] as const){
   const parts:BufferGeometry[]=[],colors:string[]=[];
   try{
    for(const [shape,list] of drawing.parts){
     if((shape==='glass'||shape==='light'?shape:'opaque')!==surface)continue;
     for(const {at,size,rotation,color} of list){
      const g=shape==='round'?new CylinderGeometry(.5,.5,1,12):shape==='ball'?new SphereGeometry(.5,10,6):new BoxGeometry();
      parts.push(g);colors.push(color);
      if(!g.index||Object.keys(g.attributes).sort().join()!=='normal,position,uv')throw new Error('Unsupported terminal geometry: '+shape);
      pose.position.set(...at);pose.rotation.set(...rotation);pose.scale.set(...size);pose.updateMatrix();
      g.applyMatrix4(pose.matrix);
     }
    }
    if(!parts.length)continue;
    const geometry=mergeGeometries(parts,false);
    if(!geometry)throw new Error('Invalid batch: '+surface);
    const material=surface==='light'?new MeshBasicMaterial({vertexColors:true,toneMapped:false}):
     new MeshStandardMaterial({vertexColors:true,...(surface==='glass'?{transparent:true,depthWrite:false,opacity:.32,metalness:.28,roughness:.18}:{roughness:.63})});
    const mesh=new Mesh(geometry,material);
    batches.push(mesh);
    // Add tint only AFTER combining the indexed position/normal/uv buffers.
    const attr=new BufferAttribute(new Uint8Array(geometry.attributes.position.count*3),3,true);
    let v=0;
    parts.forEach((g,i)=>{
     tint.set(colors[i]);
     for(let j=0;j<g.attributes.position.count;j++)attr.setXYZ(v++,tint.r,tint.g,tint.b);
    });
    geometry.setAttribute('color',attr);
    geometry.computeBoundingSphere();
    if(plane)material.clippingPlanes=[plane];
    mesh.name=drawing.profile.facadeStyle+' / '+surface;
    node.add(mesh);
   }finally{for(const g of parts)g.dispose();}
  }
 }catch(e){release();throw e;}
 return release;
}
