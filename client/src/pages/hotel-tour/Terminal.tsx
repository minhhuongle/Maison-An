import {Landmark} from './landmarks/Landmark';
import {harbour} from './landmarks/harbour';
import {busDepot} from './landmarks/busDepot';
import {airport} from './landmarks/airport';
import {Craft,useFleetTools} from './FleetModels';
import {tree} from './greenery';
import {TravelBoard} from './TravelBoard';
import {timetable,passengerAt,offset,vehicleTrip} from './timetable';
import {useMemo,useRef,useSyncExternalStore} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,InstancedMesh,Object3D} from 'three';
import {Label} from './BuildingInterior';
import {SetPieces,type Pieces} from './SetPieces';
import {Chibi} from './Shapes';
import type {Season} from './estate';
import {arrivalHistory} from './commerce/arrivalHistory';
import {counter} from './commerce/store';
import {terminals,type Hub,mod} from './transit';

type Clock={current:number};
const navy='#14314a',gold='#c79b59',ivory='#fff3d9',glass='#6196a4',snow='#f2f8ff';
const roles={airport:['Kiểm soát không lưu','Mặt đất','Tài xế VIP'],coach:['Điều độ','Phòng vé','Tài xế'],marina:['Thuyền trưởng','Soát vé','Xe điện']};
function campus(p:Pieces,h:Hub,s:Season,night:boolean,open:boolean){
 const winter=s==='Đông',lit=night||winter,port=h==='marina',air=h==='airport';
 const box=(x:number,y:number,z:number,w:number,height:number,d:number,c:string)=>p.add('box',[x,y,z],[w,height,d],c);
 const light=(x:number,y:number,z:number)=>p.ball(x,y,z,.24,lit?'#ffdc82':'#f6ebd5',lit);
 box(0,.003,-10.5,39,.117,16.7,port?'#c69c72':'#c3bbab');
 for(const i of [-1,1])for(let j=0;j<4;j++)tree(p,i*((air?15:17)+j*2.8),-5.6,s,1.1);
 if(air||port){
  const w=air?35:28;
  for(const side of [-1,1]){
   for(let i=0;i<12;i++){
    if(i<6)continue;
    const a=i/12, x=side*(1.95+w*a),z=-11-5*a*a;
    const tilt=side*Math.atan(10*a/w);
    p.add('box',[x,2.38,z],[w/12+.18,4.6,.32],glass,[0,tilt,0]);
    box(x,2.54,z+.24,.12,5,.28,gold);
    if(open&&i<4)continue;
    p.add('box',[x,5,z-1],[w/12+.35,.21,7.7],ivory,[0,tilt,0]);
    light(x,4.66,z+1.55);
   }
   for(let j=0;j<11;j++){
    box(side*(12+j*2.8),.102,-3.96,1.45,.025,.13,ivory);
    box(side*(12+j*2.8),.102,-6.33,1.45,.025,.13,ivory);
   }
   box(side*25,.032,-5.05,33,.113,5.1,'#687481');
   for(let j=0;j<6;j++)tree(p,side*(17+j*4.13),-8.35,s,.93);
  }
  box(0,-.02,-11,86,.15,16.7,'#bdb5a5');
 }
 if(air){
  box(0,.03,-32,158,.13,29,'#899297');
  box(0,.025,-57,242,.14,14.8,'#465364');
  for(let j=-29;j<=29;j++){
   if(j%2===0)box(j*4,.11,-57,4,.025,.33,ivory);
   for(const k of [-1,1])light(j*4,.2,-57+k*7);
  }
  for(const side of [-1,1]){
   box(0,.11,-57+side*6.61,241,.03,.17,ivory);
   for(let i=-5;i<=5;i++)if(i)box(side*107,.115,-57+i*1.08,9,.03,.54,ivory);
   const x=side*26+4;
   box(x,1.96,-21,2.52,.18,12.4,navy);
   box(x,4.26,-21,2.58,.22,12.5,ivory);
   for(const k of [-1,1])box(x+k*1.19,3.06,-21,.12,2.04,12.32,glass);
   for(let i=0;i<7;i++)box(x,3.11,-16-i*1.74,2.62,2.38,.086,navy);
   box(x,.97,-23,.5,1.96,.51,navy);
  }
  for(let i=0;i<11;i++)box(4,.11+i*.085,-23.3-i*.43,1.66,.18+i*.17,.44,ivory);
  for(let i=0;i<6;i++)box(i*4,.11,-29,1.5,.02,.15,gold);
  box(50,.06,-45,10,.072,25,'#78858d');box(50,.11,-44,12,.025,.21,gold);
  // Link both airside walkways back to the new T3 concourse.
  for(const side of [-1,1]){
   const x=side*26+4,to=side*15,width=Math.abs(x-to),cx=(x+to)/2;
   box(cx,9.51,-15.38,width+2,.29,2.34,'#0284C7');
   box(cx,12.13,-15.38,width+2,.21,2.34,ivory);
   for(const k of [-1,1])box(cx,10.81,-15.38+k, width,2.38,.09,glass);
   box(x,5.99,-15.38,2.74,11.98,2.88,'#0284C7');
   for(let j=0;j<4;j++)box(x,2.88+j*2.21,-13.87,2.41,1.81,.14,glass);
  }
  for(let j=-6;j<=6;j++)box(j*2,.14,-4.61,1.28,.04,.18,'#F59E0B');
 }else if(port){
  box(0,-.28,-74,321,.53,112,winter?'#547e9b':'#278e99');
  for(const x of [-26,0,26]){
   for(let i=0;i<42;i++)box(x,.25,-18.13-i*.51,3.4,.39,.48,winter?snow:'#a7744e');
   for(const side of [-1,1])for(let j=0;j<7;j++){
    p.add('drum',[x+side*1.52,.35,-19.3-j*3.05],[.26,1.32,.26],navy);
    light(x+side*1.52,1.04,-19.3-j*3.05);
   }
  }
  // From the deck opening at z=-38.19 down to the pier, then to the terminal.
  p.add('box',[0,.837,-36.985],[1.24,.11,2.56],ivory,[.354,0,0]);
  p.add('box',[0,.236,-17.84],[3,.11,2.24],ivory,[.138,0,0]);
  box(-40,2.22,-15,6,4.42,5,navy);box(-40,5,-15,7,1.3,5.25,glass);
  box(43,.08,-25,6,.38,20,'#c5b18b');
  for(let i=0;i<9;i++)p.add('drum',[43,.89+i*1.48,-30],[3.8-i*.22,1.49,3.8-i*.22],i%2?'#b65341':ivory);
  p.add('drum',[43,14,-30],[2.62,1.42,2.62],gold);
  p.add('cone',[43,15.4,-30],[3.72,1.42,3.72],winter?snow:'#93392c');
  p.ball(43,14,-28.7,1.06,'#ffdf76',true);
  for(let i=-23;i<=23;i++)tree(p,i*6,-132,s,1.4);
 }else{
  box(0,.013,-24,84,.11,16,'#505b66');
  for(let i=-12;i<=12;i++)box(3*i,.08,-30.5,1.39,.024,.12,ivory);
  for(const x of [-20,20]){
   box(x,5,-23,16,.32,9,winter?snow:'#bec8ba');
   for(const k of [-7,7])box(x+k,2.4,-20,.25,5,.25,navy);
  }
 }
}
export function Terminal({hub,season,night,time,clock,minute,section,city}:{city:{seconds:number};section?:'cut';minute?:number;hub:Hub;season:Season;night:boolean;time:Clock;clock:Clock}){
 const node=terminals[hub],air=hub==='airport',port=hub==='marina',winter=season==='Đông';
 const build=useMemo(()=>(p:Pieces)=>campus(p,hub,season,night,!!section),[hub,season,night,section]);
 const tools=useFleetTools(),vehicle=useRef<Group>(null),crew=useRef<Group>(null),flakes=useRef<InstancedMesh>(null);
 const crowd=useRef<Group>(null),foam=useRef<Group>(null),obj=useMemo(()=>new Object3D(),[]);
 const book=arrivalHistory.at(useSyncExternalStore(counter.subscribe,counter.read).book,minute);
 const transfers=book?.arrivals?.transfers?.filter(t=>t.hub===hub)??[];
 const dispatch=transfers.find(t=>t.board>=(book?.now??0)&&!t.returning);
 const dockZ=air?-29:port?-40:-23;
 const schedule=useRef(timetable(hub,0));
 useFrame(({gl})=>{
  const t=clock.current;
  if(schedule.current.serial!==Math.floor((time.current-offset[hub])/18))schedule.current=timetable(hub,time.current);
  const phase=mod(time.current-offset[hub],18);
  const run=phase>12?phase-12:0;
  const trip=vehicleTrip(hub,phase);
  const v=vehicle.current!;
  v.visible=trip.visible;
  v.position.set(trip.x,trip.y+(port?.055*Math.sin(t*2):0),trip.z);
  v.rotation.z=trip.tilt;
  v.rotation.y=trip.heading;
  if(foam.current)foam.current.visible=port&&run>0;
  if(!crew.current||!crowd.current)return;
  let count=0;
  const outbound=transfers.find(entry=>!entry.returning&&time.current>=entry.start&&time.current<entry.board);
  crowd.current.children.forEach((body,i)=>{
   const p=passengerAt(phase,i);
   const linking=outbound&&i<outbound.people&&!p.boarding;
   if(linking)body.name=outbound.id;
   else body.name='passenger-'+i;
   const u=linking?Math.max(0,Math.min(1,(time.current-outbound.start-i*.42)/(4.94-i*.42))):p.fromVehicle;
   body.visible=linking?time.current>=outbound.start+i*.42:i<schedule.current.count&&p.visible;
   if(!body.visible)return;
   count++;
   const walk=air?Math.max(0,1-u*2.7):Math.max(0,1-u*6);
   const z=dockZ+(port?1.81:air?1.04:1.42)+u*((linking?-4.77:-7.13)-dockZ);
   const pier=.14+.31*Math.min(1,Math.max(0,(-z-16.73)/2.22))+.89*Math.max(0,(-z-35.78)/2.41);
   const lateral=air?4*(1-Math.min(1,u*1.67)):port?0:4*(1-Math.min(1,u*2.45));
   body.position.set(lateral+Math.sin(u*3.14)*(i%2?.4:-.4),port?pier:(air?.12:.14)+walk*(air?1.01:.54),z);
   body.rotation.y=p.boarding?Math.PI:0;
  });
  const status=count+(phase<4?' out':phase<12?' in':' moving');
  if(gl.domElement.dataset[hub+'Passengers']!==status)gl.domElement.dataset[hub+'Passengers']=status;
  const [director,agent,driver]=crew.current.children;
  const duty=city.seconds;
  director.position.set((air?-9:port?-6.45:-4)+Math.sin(duty*.73)*1.27,air?17.6:.14,air?-12.45:port?-13.82:-15.6);
  director.rotation.y=.74*Math.sin(duty*.84);
  agent.position.set(2.07+.69*Math.sin(duty*.64),.14,-8.9);agent.rotation.y=dispatch?-1.42:Math.sin(duty)*.7;
  const escort=dispatch?Math.sin(Math.PI*Math.min(1,Math.max(0,(time.current-dispatch.start)/5))):0;
  driver.position.set(-1.14,.08,-3.44-escort*3.21);driver.rotation.y=dispatch?1.9:Math.sin(t*.73);
  if(flakes.current){
   const batch=flakes.current;
   for(let i=0;i<batch.count;i++){
    const x=(i*31%47)-23;
    obj.position.set(x+Math.sin(i+t),.071,-22-i%23);
    obj.scale.set(.86,.045,.077);obj.rotation.y=Math.sin(t+i);
    obj.updateMatrix();batch.setMatrixAt(i,obj.matrix);
   }
   batch.instanceMatrix.needsUpdate=true;
  }
 });
 return <group name={hub} position={[node.x,0,node.z]} rotation={[0,node.yaw,0]}>
  <SetPieces name={hub+'-hall'} build={build}/>
  <group position={[0,0,-11.89]}><Landmark design={air?airport:port?harbour:busDepot} detail cut={section==='cut'}/></group>
  <TravelBoard time={time} hub={hub}/>
  <Label text={node.name.toUpperCase()} width={air?13.7:12.8} height={air?1.01:.88} at={air?[0,15.58,-7.51]:[0,8.92,-7.57]}/>
  {hub==='coach'&&[-20,0,20].map((x,i)=><group key={x} position-x={x}>
   <Label text={'BAY '+(i+1)} width={2.8} height={.79} at={[0,4.11,-16.52]}/>
   {x!==0&&<Label text={x<0?'ĐÀ LẠT':'CẦN THƠ'} width={3.8} height={.49} at={[0,3.1,-21.64]}/>}
  </group>)}
  {port&&<mesh position={[0,.01,-74]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[321,112]}/><meshStandardMaterial color={winter?'#42819e':'#39adaf'} roughness={.19} metalness={.2}/></mesh>}
  {[-1,1].map(k=><group key={k} position={[k*(air||port?26:20),0,dockZ]} scale={port?.84:1}><Craft kind={hub} tools={tools}/></group>)}
  <group ref={vehicle}>
   <Craft kind={hub} tools={tools}/>
   {hub==='coach'&&<Label text="AURELIA EXPRESS" width={4.34} height={.53} at={[0,3.09,1.36]}/>}
   {port&&<group ref={foam}>{[-1,1].map(s=><mesh key={s} position={[-8,.135,s*2.42]} rotation={[0,s*.24,0]} scale={[7,.11,.38]}>
    <sphereGeometry args={[1,12,6]}/><meshBasicMaterial color="#dbfffd" transparent opacity={.79}/></mesh>)}</group>}
  </group>
  <group ref={crowd}>{[0,1,2,3,4].map(i=><group key={i} scale={.86}>
    <Chibi role="guest" luggage styleId={i+2} motion={()=>true}/>{winter&&<Scarf/>}
  </group>)}</group>
   {(port&&season==='Hạ')&&<instancedMesh ref={flakes} args={[undefined,undefined,154]} frustumCulled={false}>
    <boxGeometry/><meshBasicMaterial color='#cfffff'/>
   </instancedMesh>}
   <group ref={crew}>{roles[hub].map((name,i)=><group key={name}>
    <Chibi role={i===0?'security':i===1?'desk':'bell'} animation={()=>({state:i===2?(dispatch?'CARRY_LUGGAGE':'IDLE'):i===1&&dispatch?'TALK':'TAKE_NOTES',speed:1})}/>
    {winter&&<Scarf/>}
    {i===0&&hub==='coach'&&<mesh position={[.37,.94,.32]} rotation={[-.38,0,-.24]}><boxGeometry args={[.4,.53,.05]}/><meshStandardMaterial color={gold}/></mesh>}
    <Label at={[0,2.01,0]} text={name} width={2.57} height={.36}/>
   </group>)}</group>
 </group>;
}
export function Scarf(){
 return <><mesh position={[0,1.07,.02]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.28,.085,6,16]}/><meshStandardMaterial color="#b64637"/></mesh>
 <mesh position={[0,.79,0]}><cylinderGeometry args={[.31,.42,.61,12]}/><meshStandardMaterial color="#78432c"/></mesh></>;
}
