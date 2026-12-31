import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';

import type {Group} from 'three';
import type {Journey} from './journey';

import {BoxGeometry,MeshStandardMaterial} from 'three';
const block=new BoxGeometry();
const paints=new Map<string,MeshStandardMaterial>();
// Crisp continuous wall edges, independent of wall length.
function Box({at,size,color,name,visible=true}:{at:[number,number,number];size:[number,number,number];color:string;name?:string;visible?:boolean}){
  if(!paints.has(color))paints.set(color,new MeshStandardMaterial({color,roughness:.8}));
  return <mesh geometry={block} position={at} scale={size} name={name} visible={visible} material={paints.get(color)} dispose={null}/>;
}
import {Label} from './BuildingInterior';

// Personnel are fictional. The same hotel clock drive the phone and the floor.
import {LoadingBay} from './LoadingBay';
import { departments,rearWalls } from './pa01';
import {level,type Floor} from './building';
import {OfficeScene} from './OperationsScene';
function SlidingDoor({world,x,z,turn=false,staff=false}:{world:Journey;x:number;z:number;turn?:boolean;staff?:boolean}){
  const leaf=useRef<Group>(null),id='door/'+x.toFixed(2)+'/'+z.toFixed(2);
  useFrame((_,dt)=>{
    if(!leaf.current)return;
    const offset=world.slides.get(id)??0;
    leaf.current.position.x=offset;
    if(world.paused)return;
    const [u,v]=world.actor.at,open=world.get().floor===1&&world.get().management&&Math.hypot(u-x,v-z)<1.55;
    const target=open?1.35:0;
    leaf.current.position.x+=Math.sign(target-leaf.current.position.x)*Math.min(dt*4,Math.abs(target-leaf.current.position.x));
    world.slides.set(id,leaf.current.position.x);
  });
  return <group name={id} position={[x,0,z]} rotation={[0,turn?-Math.PI/2:0,0]}>
    {[-1,1].map(k=><group key={k}>
      <Box at={[k*.715,1.13,0]} size={[.085,2.26,.206]} color="#623d29"/>
      <Box at={[k*.676,1.13,0]} size={[.016,2.26,.218]} color="#d3ac6f"/>
    </group>)}
    <Box at={[0,2.24,0]} size={[1.52,.12,.22]} color="#633c2c"/>
    <group ref={leaf} name={id+'/leaf'}>
      <Box at={[0,1.11,0]} size={[1.3,2.22,.08]} color="#694a36"/>
      <Box name={id+'/glass'} at={[0,1.46,0]} size={[.77,.85,.09]} color="#a3b9af"/>
      {[-1,1].map(k=><Box key={k} at={[.5,1.1,k*.07]} size={[.04,.38,.06]} color="#dcb15c"/>)}
    </group>
    <Box at={[0,2.57,0]} size={[1.32,.86,.14]} color="#c5ac86"/>
    {staff&&<><Box at={[-.72,1.23,.11]} size={[.21,.35,.08]} color="#193645"/>
      <Label text="ACCÈS · THẺ NHÂN VIÊN" at={[0,2.34,.08]} width={1.53} height={.19}/></>}
  </group>
}
export function ServiceOffice({world,floor,cut}:{world:Journey;floor:Floor;cut:boolean}){
  const lobby=floor===1, height=level(floor).height;
  return <group>
    {lobby&&rearWalls.map(([x,z,w,d],i)=><Box key={i} name={'wall/'+floor+'/'+i} at={[x,height/2,z]} size={[w,height,d]} color={i%2?'#e5d5b9':'#d3be9c'}/>)}
    {(world.get().management||cut&&(lobby||floor===6))&&<OfficeScene world={world} floor={floor} cut={cut}/>}
    {lobby&&<>
      <LoadingBay world={world}/>
      {departments.map(({x,side,door,name})=><group key={name}>
        <SlidingDoor world={world} x={x} z={door[1]}/>
        <Label text={name} at={[x,2.38,door[1]+side*.1]} rotation={[0,side===1?0:Math.PI,0]} width={1.91} height={.27}/>

      </group>)}
    </>}
  </group>;
}
