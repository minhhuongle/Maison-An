import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {Landmark} from './landmarks/Landmark';
import {express,railway} from './landmarks/rail';
import {Label} from './BuildingInterior';
import {TravelBoard} from './TravelBoard';
import {SITE_SCALE} from './building';
import {offset} from './timetable';
import {mod} from './transit';

export function RailStation({time,cut}:{time:{current:number};cut:boolean}){
 const train=useRef<Group>(null),hour=useRef<Group>(null),minute=useRef<Group>(null);
 useFrame(()=>{
  const t=time.current,phase=mod(t-offset.rail,18);
  hour.current!.rotation.z=-Math.PI*t/360;
  minute.current!.rotation.z=-Math.PI*t/30;
  // Same departure minute as the board. Rewind is a pure time lookup.
  const elapsed=phase<=12?0:phase<15?phase-12:phase-18;
  train.current!.position.x=6.7*elapsed*Math.abs(elapsed);
  train.current!.visible=Math.abs(elapsed)<2.96;
 });
 return <group name="rail" position={[75,0,-159.8]}>
  <group position-z={-11.89}>
   <Landmark design={railway} detail cut={cut}/>
   <group ref={train} position-z={-1.9}><Landmark design={express} detail cut={false}/></group>
   <group scale-x={1/SITE_SCALE}>
   <group ref={hour} position={[0,10.55,5.29]}><mesh position-y={.36}><boxGeometry args={[.14,.81,.05]}/><meshBasicMaterial color="#334155"/></mesh></group>
   <group ref={minute} position={[0,10.55,5.31]}><mesh position-y={.54}><boxGeometry args={[.084,1.14,.06]}/><meshBasicMaterial color="#B91C1C"/></mesh></group>
   </group>
   <Label text="GA SÀI GÒN" width={5.7} height={.87} at={[7.9,9.12,5.19]}/>
   <Label text="1 · PLATFORM" width={3.26} height={.78} at={[-9,4.51,4.56]}/>
  </group>
  <TravelBoard hub="rail" time={time}/>
 </group>;
}
