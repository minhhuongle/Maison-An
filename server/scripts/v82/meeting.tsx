// Camera test bench: use the real executive floor, crew, route planner, joints and laptop hand-off.
import {createRoot} from 'react-dom/client';
import {Canvas,useFrame} from '@react-three/fiber';
import {useState} from 'react';
import {Journey} from './journey';
import {level} from './building';
import ExecutiveFloor from './management/ExecutiveFloor';
import StaffElevator from './StaffElevator';
import {Landing} from './BuildingInterior';
import {seats} from './executiveLayout';
import {Workspace} from './management/simulation/workspace';

const world=new Journey(),board=new Workspace();
board.setProfile('Bối','Chị',540);
world.startManagement();world.setExecutiveRoster(['A13'],[]);world.setManagementScene('prepare');
world.meetingDoor.request(true);
const rate=Number(location.hash.substring(1))||1;
const log=window.log=[];
const label=document.querySelector('label');
let doneAt=0,departure=0;
const floor=level(6).elevation;
function Unit(){
 const [,update]=useState(0);
 useFrame(({camera,gl},dt)=>{
   const before=world.seconds;
   const t=world.seconds+=Math.min(.1,dt);
   if(Math.floor(before/2)!==Math.floor(t/2))board.tick(rate);
   world.executiveCrewClock=t;
   world.meetingDoor.update(dt,[]);
   const first=t<4.7;
   const state=world.get();
   state.managementDoor=true;
   state.boardroomVisited=true;
   if(state.floor!==(first?1:6)){
     state.floor=first?1:6;
     update(v=>v+1);
   }
   const amount=Math.max(0,Math.min(1,(t-3.5)/1.84));
   world.staffCabin.y=.15+amount*(floor-.15);
   world.staffCabin.open=t<3.35||t>5.35?1:0;
   if(!doneAt&&world.executiveReady.size)doneAt=t;
   if(doneAt&&t>doneAt+2&&t<doneAt+5&&!state.managementSpeaker)world.setManagementScene('prepare','A13');
   if(doneAt&&t>doneAt+5&&!departure){departure=t;world.setManagementScene('depart');}
   const data=gl.domElement.dataset;
   const seat=seats[1].anchor;
   const [x,z]=world.executiveWalkers.get('A13')??(t<6?[9.25,-9.5]:[seat[0],seat[2]]);
   const eye=first?[11.85,1.81,-6.2]:x>4?[x-1.06,floor+2.61,z+4.61]:[x+1.93,floor+2.32,z+3.04];
   camera.position.set(...eye);
   camera.lookAt(x,.82+(first?.15:floor),z);
   const phase=first?'T1':departure?'Rời họp':state.managementSpeaker?'Phát biểu':doneAt?'Đã ngồi':'T2';
   label.textContent='A13   ·   '+rate+'×   /   '+phase+'   '+t.toFixed(1)+' s';
   if((log.at(-1)?.[0]??-1)<t-.15)log.push([+t.toFixed(2),phase,x,z,data.executiveCarriedLaptops,data.executiveDeskLaptops,world.executiveReady.size,board.data.minute]);
   window.clock=t;
   window.done=departure&&t-departure>23||t>60;
 },-1);
 return <>
  <StaffElevator world={world} state={world.get()}/>
  <Landing floor={1}/><Landing floor={6}/>
  <group position={[0,floor,0]}>
    <ExecutiveFloor world={world} state={world.get()} lang="vi" low/>
  </group>
  <mesh rotation={[-Math.PI/2,0,0]} position={[9,.125,-9]}><planeGeometry args={[3,3]}/><meshStandardMaterial color="#bd9d81"/></mesh>
 </>;
}
createRoot(document.getElementById('root')).render(<Canvas camera={{fov:46}}><color attach="background" args={['#c2d6d9']}/><ambientLight intensity={1.58}/><directionalLight position={[2,5,4]} intensity={1.7}/><Unit/></Canvas>);
