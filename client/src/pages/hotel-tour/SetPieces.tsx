import {tintPlant} from './foliage';
import type {Season} from './estate';
import {createContext,useContext,useLayoutEffect,useMemo,useRef} from 'react';
import {Color,InstancedMesh,Object3D,Shape as Outline} from 'three';
import type {XYZ} from './building';

export const SeasonScope=createContext<Season>('Đông');
type Shape='leaf'|'box'|'ball'|'cone'|'drum'|'light'|'star';
const star=new Outline();
for(let i=0;i<10;i++){
  const a=i*Math.PI/5,r=i%2?.215:.5;
  if(i===0)star.moveTo(0,r);
  else star.lineTo(Math.sin(a)*r,Math.cos(a)*r);
}
star.closePath();
type Piece={at:XYZ;size:XYZ;color:string;rotation?:XYZ};

// One draw per shape. Local coordinates stay intact when levels are exploded.
export class Pieces {
  groups=new Map<Shape,Piece[]>();
  add(shape:Shape,at:XYZ,size:XYZ,color:string,rotation?:XYZ){
    let list=this.groups.get(shape);
    if(!list)this.groups.set(shape,list=[]);
    list.push({at,size,color,rotation});
  }
  ball(x:number,y:number,z:number,d:number,color:string,lit=false){
    this.add(lit?'light':'ball',[x,y,z],[d,d,d],color);
  }
}

function Batch({shape,list,alwaysVisible}:{shape:Shape;list:Piece[];alwaysVisible?:boolean}){
  const season=useContext(SeasonScope);
  const ref=useRef<InstancedMesh>(null);
  useLayoutEffect(()=>{
    const batch=ref.current!,part=new Object3D(),tint=new Color();
    list.forEach(({at,size,color,rotation},i)=>{
      part.position.set(...at);
      part.rotation.set(...(rotation??[0,0,0] as XYZ));
      part.scale.set(...size);
      part.updateMatrix();
      batch.setMatrixAt(i,part.matrix);
      batch.setColorAt(i,tint.set(tintPlant(color,i,season)));
    });
    batch.instanceMatrix.needsUpdate=true;
    if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
    batch.computeBoundingSphere();
  },[list,season]);
  return <instancedMesh ref={ref} frustumCulled={!alwaysVisible} name={shape} args={[undefined,undefined,list.length]}>
    {shape==='star'?<extrudeGeometry args={[star,{depth:.085,bevelEnabled:false}]}/>:
      shape==='box'?<boxGeometry/>:shape==='cone'?<coneGeometry args={[.5,1,12]}/>:
      shape==='leaf'?<sphereGeometry args={[.5,6,4]}/>:shape==='drum'?<cylinderGeometry args={[.5,.5,1,14]}/>:<icosahedronGeometry args={[.5,0]}/>}
    {shape==='light'||shape==='star'?<meshBasicMaterial toneMapped={false}/>:<meshStandardMaterial roughness={.73}/>}
  </instancedMesh>;
}

export function SetPieces({name,build,alwaysVisible}:{name:string;alwaysVisible?:boolean;build:(parts:Pieces)=>void}){
  const batches=useMemo(()=>{
    const pieces=new Pieces();
    build(pieces);
    return [...pieces.groups];
  },[build]);
  return <group name={name}>{batches.map(([shape,list])=><Batch alwaysVisible={alwaysVisible} key={shape} shape={shape} list={list}/>)}</group>;
}
