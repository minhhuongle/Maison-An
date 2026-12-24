import {Label} from './BuildingInterior';
import {SoftBox as Box} from './Shapes';
import {level,type Floor} from './building';
import {paRooms} from './pa01';
import {DoorWreath} from './Christmas';

export function RoomGallery({floor}:{floor:Floor}){
 const height=level(floor).height;
 return <>
   <Box at={[0,.021,0]} size={[18.5,.032,1.96]} color={floor===2?'#285c5c':floor===3?'#172a47':'#895a3e'}/>
   {[-1,1].map(dir=><Box key={dir} at={[0,.041,dir*.86]} size={[18.35,.012,.041]} color="#dab87c"/>)}
   {paRooms.filter(r=>r.floor===floor).map(({roomId,width,x,door,bed,side})=>
    <group key={roomId} position={[x,0,door[1]]} rotation={[0,side>0?Math.PI:0,0]}>
      {[-1,1].map(sign=><Box key={sign} at={[sign*(width/4+.31),height/2,0]} size={[width/2-.6,height,.16]} color="#e2d3b6"/>)}
      <Box at={[0,height/2+1,0]} size={[1.24,height-2,.16]} color="#ad855e"/>
      <Box at={[0,1.04,0]} size={[1.22,2.08,.106]} color="#67422a"/>
      <Box at={[0,1.04,.06]} size={[1.03,1.85,.023]} color="#795236"/>
      <Box at={[.44,1.04,.12]} size={[.15,.36,.11]} color="#172a3b"/>
      <Box at={[.36,1.03,.2]} size={[.27,.049,.049]} color="#d0ad6c"/>
      <Label text={roomId} at={[0,1.54,.09]} width={.54} height={.22}/>
      <DoorWreath/>
      <Label text={bed} at={[-.93,1.41,.094]} width={.46} height={.16}/>
    </group>)}
   <Box at={[-8.2,1.04,3.49]} size={[1.8,2.08,.74]} color="#785236"/>
   <Label text="ĐỒ VẢI" at={[-8.2,1.5,3.09]} rotation={[0,Math.PI,0]} width={.93} height={.2}/>
 </>;
}
