import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,InstancedMesh,Object3D} from 'three';
import {FLOOR_CONFIG,level,storyBuilding,type Floor} from './building';
import type {Journey} from './journey';
import {SetPieces,type Pieces} from './SetPieces';
const brass='#bd935e',steel='#596977';
export function aperture(y:number,open:number,at:number){
 return Math.abs(at-y)<.055?Math.max(0,Math.min(1,open)):0;
}
export function ElevatorShaft({world,staff,floor,travel=false,model=false}:{world:Journey;staff:boolean;floor?:Floor;travel?:boolean;model?:boolean}){
 const lift=staff?storyBuilding.staffLift:storyBuilding.lift;
 const low=level(1).elevation-1.2,top=level(5).elevation+3.1;
 const start=floor&&!travel?level(floor).elevation:low;
 const end=floor&&!travel?start+level(floor).height:top;
 const stops=FLOOR_CONFIG.filter(l=>l.elevation>=start&&l.elevation<end);
 const rig=useRef<Group>(null),doors=useRef<InstancedMesh>(null);
 const o=useMemo(()=>new Object3D(),[]);
 const build=useMemo(()=>(p:Pieces)=>{
  const length=end-start;
  for(const side of [-1,1]){
   for(const z of [-1.29,.99])p.add('box',[side*1.14,length/2,z],[.09,length,.1],brass);
   p.add('box',[side*1.06,length/2,-.2],[.055,length,.1],steel);
  }
  for(const l of stops){
   const y=l.elevation-start;
   for(const x of [-1,1])p.add('box',[x,y+1.08,1],[.15,2.16,.16],brass);
   p.add('box',[0,y+2.18,1],[2.28,.12,.17],brass);
   p.add('box',[0,y+.035,1],[2.23,.07,.21],steel);
   const h=Math.max(.04,l.height-2.24);
   p.add('box',[0,y+2.24+h/2,1],[2.22,h,.08],steel);
   p.add('light',[0,y+1.9,-1.21],[.64,.06,.05],'#ffdb88');
  }
  if(start===low)p.add('box',[0,0,0],[2.4,.2,2.6],steel);
  if(end===top){
   p.add('box',[0,length,0],[2.55,.22,2.8],steel);
   p.add('drum',[0,length-.31,-.35],[.56,.74,.56],brass,[0,0,Math.PI/2]);
  }
 },[start,end]);
 useFrame(()=>{
  const car=staff?(world.cateringAvailable&&world.banquetCar||world.staffCabin):world.get().lift.phase==='idle'&&world.visitCabin?world.visitCabin:world.cabin;
  if(!doors.current||!rig.current)return;
  stops.forEach((l,i)=>{
   const gap=aperture(car.y,car.open,l.elevation);
   for(let j=0;j<2;j++){
    o.position.set((j?1:-1)*(.46+.91*gap),l.elevation-start+1.09,lift.doorZ-lift.z);
    o.scale.set(.918,2.09,.065);o.updateMatrix();
    doors.current!.setMatrixAt(i*2+j,o.matrix);
   }
  });
  doors.current.instanceMatrix.needsUpdate=true;
  const guide=rig.current.children;
  const counter=top+low-car.y-1.4;
  guide[0].position.set(0,counter-start,-1.12);
  guide[1].position.y=car.y-start+1.09;
  guide[1].visible=model;
  for(let i=2;i<guide.length;i++){
   const a=i<5?car.y+2.16:counter+.64;
   guide[i].position.y=(top+a)/2-start;
   guide[i].scale.y=Math.max(.01,top-a);
  }
 });
 const H=end-start;
 return <group name={staff?'shaft/service':'shaft/guest'} rotation={[0,lift.facingAngle,0]} position={[lift.x,start,lift.z]}>
  <SetPieces name="rails" build={build}/>
  <instancedMesh ref={doors} args={[undefined,undefined,stops.length*2]} frustumCulled={false}>
   <boxGeometry/><meshStandardMaterial color="#bb945c" metalness={.6} roughness={.4}/>
  </instancedMesh>
  {([-1,0,1]).map(k=><mesh key={k} position={[k*1.14,H/2,k?-.15:-1.3]}>
   <boxGeometry args={k?[.04,H,2.32]:[2.3,H,.055]}/><meshStandardMaterial transparent depthWrite={false} opacity={.35} color="#658688" metalness={.4}/>
  </mesh>)}
  <group ref={rig} visible={!floor||travel}>
   <mesh><boxGeometry args={[1.07,1.32,.17]}/><meshStandardMaterial color={steel}/></mesh>
   <mesh><boxGeometry args={[1.98,2.18,1.78]}/><meshStandardMaterial color="#34555c"/></mesh>
   {Array.from({length:6},(_,i)=><mesh key={i} position={[(i%3-1)*.22,0,i<3?0:-1.12]}>
    <cylinderGeometry args={[.024,.024,1,6]}/><meshStandardMaterial color={steel}/>
   </mesh>)}
  </group>
 </group>
}
