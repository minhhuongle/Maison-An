import {patrolMinute} from './custody';
import {HospitalCare} from './HospitalCare';
import {Detention} from './Detention';
import {Landmark} from './landmarks/Landmark';
import {hospital} from './landmarks/hospital';
import {market} from './landmarks/market';
import {police} from './landmarks/police';
import {useRef,type MutableRefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {SetPieces,type Pieces} from './SetPieces';
import {Label} from './BuildingInterior';
import {Chibi,SoftBox as Box} from './Shapes';
import {civicZ,precincts} from './transit';
import {admission,incidentAt,landScale,lotScale,venues,villas,type Venue} from './civicPlan';
import type {Journey,Snapshot} from './journey';

const ivory='#fff4d8',navy='#162c40',aqua='#75aeb8';
const signs={hospital:'CẤP CỨU  •  115',police:'CẢNH SÁT  •  113',market:'SIÊU THỊ'};
const designs={hospital,police,market};
type Clock=MutableRefObject<number>;
function homes(p:Pieces){
 for(const {x,z} of villas){
  const s=lotScale(x,z,10,12);
  const box=(u:number,y:number,v:number,w:number,h:number,d:number,c:string,r=0)=>
   p.add('box',[x+u*s,y,z+v*s],[w*s,h,d*s],c,[0,0,r]);
  box(0,.06,0,10,.12,12,'#819957');
  box(0,2.48,.6,7.8,4.9,6.6,'#fffaf0');
  for(const k of [-1,1]){
   box(k*2,5.52,.6,4.6,.21,7.55,'#8d4534',-k*.36);
   box(k*4.9,.5,0,.12,1,12,ivory);
   box(k*3,.49,-5.86,3.89,.16,.17,ivory);
   for(let i=0;i<13;i++)box(k*(1.12+i*.31),.54,-5.86,.148,1.08,.14,ivory);
   for(let i=0;i<6;i++)box(k*(.08+i*.17),.62,-5.86,.063,1.24,.08,navy);
   box(k*.52,1.09,-5.86,1.05,.093,.086,navy);
   for(const y of [1.21,3.45]){
    box(k*2.35,y,-2.74,1.25,1.28,.09,aqua);
    p.add('drum',[x+k*2.35*s,y+.64,z-2.74*s],[1.25*s, .1,1.25*s],aqua,[Math.PI/2,0,0]);
    box(k*2.35,y+.16,-2.81,.06,1.66,.08,ivory);
   }
  }
  box(0,1.15,-2.78,1.81,2.3,.2,'#483429');
  box(0,.14,-4.33,2,.07,3.12,'#d6b99a');
 }
}
function forecourt(p:Pieces){
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>p.add('box',[x,y,z],[w,h,d],c);
 box(0,.04,7.81,18.95,.08,3.64,'#68717b');
 for(const x of [-9,-7,-5,-3,3,5,7,9]){
  box(x,.09,7.76,.061,.04,3.42,'#e3dcbd');
  if(x===-5||x===-3)continue;
  box(x,.64,9.43,.12,1.25,.12,navy);
 }
 for(const x of [-8,6])for(const y of [.51,1.11])box(x,y,9.43,x<0?2:6,.07,.08,navy);
 for(const x of [-7.89,6.12]){
  box(x,.64,7.62,1.61,.61,3.04,'#1E3A8A');box(x,1.13,7.56,1.45,.55,1.89,'#364559');
  box(x,.61,9.14,1.63,.25,.08,ivory);box(x,1.51,7.61,.93,.14,.27,'#2563eb');
  for(const side of [-1,1])for(const z of [6.72,8.52])box(x+side*.78,.38,z,.18,.54,.53,navy);
 }
}
function ambulanceLane(p:Pieces){
 p.add('box',[-4.3,.044,7.6],[7.24,.09,3.84],'#bbc6c9');
 for(const x of [-7.64,-1.11])p.add('box',[x,.104,7.6],[.16,.025,3.83],'#DC2626');
 p.add('box',[-4.3,.105,7.6],[1.82,.03,.54],'#DC2626');
 p.add('box',[-4.3,.105,7.6],[.54,.03,1.82],'#DC2626');
}
function ResponseTeam({time,id,world}:{time:Clock;id:Venue;world:Journey}){
 const squad=useRef<Group>(null),escort=useRef<Group>(null),walking=useRef(false);
 useFrame(({gl})=>{
  const e=incidentAt(id,time.current,world.estate?.conflict);
  if(gl.domElement.dataset[id]!==e.phase)gl.domElement.dataset[id]=e.phase;
  if(!squad.current)return;
  const g=squad.current;
  g.visible=e.active&&e.elapsed>=11;
  if(!g.visible)return;
  walking.current=e.entry<1;
  const [x,z]=admission(e.entry);
  g.position.set(x,.15,z);


 });
 return <>
  <group ref={squad} rotation={[0,Math.PI,0]}>
    <group>
     <Box at={[0,.8,0]} size={[1.1,.22,2.27]} color={ivory}/>
     {[-1,1].map(k=><Box key={k} at={[0,.4,k*.88]} size={[.89,.78,.11]} color={aqua}/>)}
     <group position={[0,1.24,-.77]} rotation={[Math.PI/2,0,0]}><Chibi role="guest" shadow={false}/></group>
    </group>
    <group ref={escort}>{[-1,1].map(k=><group key={k} position={[k*.94,0,0]}>
     <Chibi role="house" motion={()=>walking.current} gesture={()=>'carry'}/>
    </group>)}</group>
  </group>
 </>
}
// An intervention at the south entrance precedes departure. Re-evaluate the
// approach instead of scheduling timers so a second seek has the same actors.
function Patrol({time}:{time:Clock}){
 const group=useRef<Group>(null);
 useFrame(()=>{
  const g=group.current;if(!g)return;
  const t=time.current%1440-patrolMinute;
  g.visible=t>=0&&t<3;
  if(!g.visible)return;
  const u=Math.max(0,(t-1)/2);
  g.position.set(2.25+3.75*u,.13,26+5.6*u);
  g.rotation.y=Math.atan2(3.75,5.6);
  g.children[0].visible=t>=1;
  for(let i=1;i<=2;i++)g.children[i].position.z=-.72+Math.max(0,1-t)*4.2;
 });
 return <group ref={group}>
  <Chibi role="guest" motion={()=>time.current%1440>=patrolMinute+1}/>
  {[-1,1].map(k=><group key={k} rotation={[0,0,0]} position={[k*.81,0,0]}>
    <Chibi role="security" motion={()=>true} gesture={()=> 'carry'}/>
  </group>)}
 </group>
}
function EmergencyVan({id,time,world}:{id:Venue;time:Clock;world:Journey}){
 const car=useRef<Group>(null),lamp=useRef<Group>(null);
 useFrame(()=>{
  const v=car.current;if(!v)return;
  const e=incidentAt(id,time.current,world.estate?.conflict);
  v.visible=e.active&&e.elapsed>=.5;
  if(!e.active)return;
  v.position.set(e.vehicle[0],.12,e.vehicle[1]);
  v.rotation.y=Math.sign(precincts[id])*Math.PI/2*Math.min(1,Math.max(0,10-e.elapsed));
  if(lamp.current)lamp.current.visible=Math.sin(time.current*13)>0;
 });
 return <group ref={car}>
  <Box at={[0,.89,0]} size={[1.96,1.28,3.9]} color="#fff9ef"/>
  <Box at={[0,1.36,.14]} size={[1.99,.58,3.28]} color={navy}/>
  <Box at={[0,.86,0]} size={[2,.26,3.94]} color={id==='police'?navy:'#be302b'}/>
  <Box at={[0,1.42,-1.87]} size={[1.67,.48,.18]} color={aqua}/>
  {[-1,1].map(k=><Box key={k} at={[k*.72,.57,-1.99]} size={[.32,.19,.09]} color="#dc4b2b" glow={.6}/>)}
  <group ref={lamp}><Box at={[0,1.74,0]} size={[1.17,.19,.32]} color="#ff3a28" glow={1}/></group>
  {[-1,1].flatMap(x=>[-1,1].map(z=><mesh key={x+'/'+z} rotation={[0,0,Math.PI/2]} position={[x,.32,z*1.27]}><cylinderGeometry args={[.34,.34,.2,12]}/><meshStandardMaterial color="#172030"/></mesh>))}
 </group>
}
function Building({id,world,time,detail,section}:{id:Venue;world:Journey;time:Clock;detail:boolean;section:Snapshot['section']}){
 const height=id==='hospital'?12.62:id==='police'?12.68:13.12;
 const scale=landScale(id);
 return <group name={id} position={[precincts[id],0,civicZ]} rotation={[0,Math.PI,0]} scale={[scale,1,scale]}>
  <mesh position={[0,.039,4.98]}><boxGeometry args={[18.95,.07,2.55]}/><meshStandardMaterial color={id==='police'?'#68717b':'#d4cbb5'}/></mesh>
  <Landmark design={designs[id]} detail={detail} cut={section==='cut'}/>
  {id!=='market'&&<SetPieces name={id+'-arrival'} build={id==='police'?forecourt:ambulanceLane}/>}
  <Label text={signs[id]} at={[0,height,section?3.89:6.26]} width={6.8} height={.74}/>
  {detail&&id==='hospital'&&<HospitalCare world={world}/>}
  {detail&&id==='hospital'&&<ResponseTeam {...{id,time,world}}/>}
  {detail&&id==='police'&&<Detention world={world}/>}
 </group>
}
export function CivicQuarter({time,world,vehicles}:{time:Clock;world:Journey;vehicles:boolean}){
 const s=world.get();
 return <>
  <SetPieces name="villas" build={homes}/>
  {venues.map(id=><Building key={id} {...{id,world,time}} detail={s.camera===id} section={s.camera===id?s.section:undefined}/>)}
  {vehicles&&<Patrol time={time}/>}
  {vehicles&&venues.filter(id=>id!=='market').map(id=><EmergencyVan key={id} {...{id,world,time}}/>)}
 </>
}
