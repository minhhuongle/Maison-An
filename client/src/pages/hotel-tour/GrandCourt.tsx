import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {DoubleSide,Group} from 'three';
import {Label} from './BuildingInterior';
import {SetPieces,type Pieces} from './SetPieces';
import {Chibi} from './Shapes';
import {bayXs,benches,carAt,clamp,gate,guardAt,shifts,weddingRun} from './hospitalityRoutes';
import {arrivalHistory} from './commerce/arrivalHistory';
import {counter} from './commerce/store';
import type {Journey} from './journey';
import {Scarf} from './Terminal';

const gold='#c59956',ink='#132f36',cream='#fff3db',stone='#d7c8b5';
function court(p:Pieces,winter:boolean){
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>p.add('box',[x,y,z],[w,h,d],c);
 const disk=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>p.add('drum',[x,y,z],[w,h,d],c);
 // Swept driveway with separate curbs, granite joints and a central oval garden.
 for(const side of [-1,1]){
  box(side*12,.014,23.41,3.9,.079,10.98,'#79746e');
  for(const k of [-1,1])box(side*12+k*1.82,.063,24.44,.081,.016,8.74,cream);
  for(let j=0;j<3;j++)p.add('box',[12*side,.07,25.23+j*.46],[.41,.015,.16],cream);
  for(const k of [-1,1])p.add('box',[side*12+k*.223,.069,23.11],[.72,.023,.11],cream,[0,side*k*.72,0]);
  for(const z of [9.8,12.83,15.9]){
   const x=3.08*side;
   disk(x,1.48,z,.135,2.87,.135,gold);
   for(const y of [.24,2.75])disk(x,y,z,.32,.29,.32,ink);
   p.ball(x,2.42,z,.24,'#fff2ac',true);
  }
  box(3.08*side,2.94,14.01,.18,.21,11.94,ink);
  box(3.08*side,3.06,14.01,.201,.033,11.96,gold);
  for(let i=0;i<5;i++)box(side*(4.86+i*1.72),.085,14.88,.021,.009,4.26,stone);
 }
 box(0,.021,18.8,27.82,.078,3.65,'#79746e');
 box(0,.062,17.12,27.41,.013,.08,cream);
 box(0,.063,20.54,20.35,.013,.088,cream);
 for(let i=0;i<6;i++)box(0,.085,11.99+i*.97,27.5,.01,.021,'#9c9484');
 box(0,.091,14.02,2.21,.027,5.79,'#832339');
 for(const k of [-1,1])box(k*1.04,.112,14.02,.058,.01,5.79,gold);
 for(const x of bayXs){
  for(const k of [-1,1])box(x+k*1.21,.099,12.34,.044,.015,3.61,cream);
  box(x,.095,10.55,2.47,.018,.058,cream);
  box(x,.16,10.78,1.22,.16,.18,ink);
 }
 disk(0,.053,23.7,16.78,.123,5.88,stone);
 disk(0,.113,23.7,16.22,.08,5.57,winter?'#edf3fd':'#658557');
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24,x=7.22*Math.cos(a),z=23.7+2.21*Math.sin(a);
  p.ball(x,.27,z,.52,winter?cream:'#366147');
  p.ball(x,.52,z,.2,i%3?'#ffdba7':'#ce6677');
 }
 for(const k of [-1,1])for(const u of [4,5.44]){
   disk(k*u,.68,23.7,.17,1.27,.17,'#936a43');
   p.add('cone',[k*u,1.84,23.7],[1.27,2.51,1.27],winter?'#edf8ff':'#244e44');
 }
 // Guard lodge faces east, with a desk, open porch and two terminals.
 box(-15.46,.22,24.5,2.41,.38,2.6,ink);
 for(const i of [-1,1])for(const j of [-1,1])box(-15.46+i*1.04,1.57,24.5+j*1.14,.096,2.51,.096,gold);
 box(-15.46,2.82,24.5,2.72,.23,2.91,ink);box(-15.46,2.98,24.5,2.87,.09,3.03,gold);
 disk(-15.46,3.1,24.5,2.38,.19,2.4,ink);
 p.add('ball',[-15.46,3.14,24.5],[2.3,1.22,2.33],winter?'#f5f9ff':'#35605b');
 p.ball(-15.46,3.82,24.5,.27,gold);
 box(-14.98,.78,24.5,.64,.76,1.74,'#8c6442');
 for(const j of [-1,1]){
  box(-14.87,1.42,24.5+j*.38,.12,.52,.68,ink);
  box(-14.79,1.44,24.5+j*.38,.05,.43,.56,'#8bd6ed');
 }
 box(-13.9,.58,24.41,.31,1.07,.36,ink);
 for(const z of [15,-3.8])box(22.22,.023,z,5.53,.08,2.86,'#968877');
 box(19.8,.021,5.6,3.02,.078,21.56,'#968877');
 for(const k of [-1,1])box(19.8+k*1.42,.068,5.58,.062,.013,18.52,cream);
 for(const x of [-14.48,-16.03])box(x,.017,20,1.39,.078,9.44,stone);
 for(const k of [-1,1])box(-15.22+k*1.15,1.28,-21.44,.16,2.58,.23,ink);
 box(-15.22,2.62,-21.44,2.56,.37,.22,gold);
 if(winter)for(const k of [-1,1])for(const z of benches)box(k*16.22,.607,z,1.92,.043,.48,'#f9fcff');
}
export function Coach({color=ink}:{color?:string}){
 const build=useMemo(()=>(p:Pieces)=>{
  const b=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>p.add('box',[x,y,z],[w,h,d],c);
  b(0,.51,0,1.49,.56,3.09,color);b(0,1,0,1.32,.49,2.19,'#305063');b(0,1.26,0,1.41,.093,2.16,color);
  for(const k of [-1,1]){
   b(k*.68,.98,.03,.07,.48,.083,color);
   b(k*.46,.59,1.56,.32,.14,.04,'#ffed9c');b(k*.48,.59,-1.56,.3,.14,.04,'#e13935');
   for(const j of [-1,1])p.add('drum',[k*.722,.31,j*.96],[.5,.17,.5],'#1b222a',[0,0,Math.PI/2]);
  }
 },[color]);
 return <><SetPieces build={build} name="VIP"/>
 <group name="coach-door" position={[.757,0,.32]}>
  <mesh position={[0,.63,-.47]}><boxGeometry args={[.061,.64,.95]}/><meshStandardMaterial color={color}/></mesh>
  <mesh position={[0,1.06,-.47]}><boxGeometry args={[.05,.31,.95]}/><meshStandardMaterial color="#6d91a0" transparent opacity={.82}/></mesh>
  <mesh position={[.03,.79,-.72]}><boxGeometry args={[.045,.048,.24]}/><meshStandardMaterial color={gold}/></mesh>
 </group></>;
}
function gardenTime(now:number,i:number){return (now+12*i)%38}
function Rest({world,i}:{world:Journey;i:number}){
 const pair=useRef<Group>(null),state=useRef(0);
 const side=i<3?-1:1,z=benches[i%3];
 useFrame(({camera})=>{
  const t=gardenTime(world.venueMinute,i),g=pair.current!;
  g.visible=t<32&&camera.position.distanceTo(g.position)<90;
  if(!g.visible)return;
  const f=Math.min(t,32-t),walk=clamp(f/4);
  state.current=f;
  g.position.set(side*(15.26+.96*walk),.058,z+1.52*(1-walk));
  g.rotation.y=f<4?Math.atan2(side*.96,-1.52)+(t>16?Math.PI:0):0;
 });
 return <group ref={pair}>{[-1,1].map(d=><group key={d} position={[d*.47,0,0]} rotation={[0,-d*.39,0]} scale={.83}>
  <Chibi role="guest" styleId={i*3+d+5} outfit="formal" animation={()=>state.current<4?{state:'WALK',speed:1}:{state:'SITTING',progress:clamp((state.current-4)*2),seat:'upright'}} gesture={()=>state.current>5&&Math.sin(state.current+d)>0?'speak':undefined}/>
  {world.season==='Đông'&&<Scarf/>}
 </group>)}</group>
}
export function GrandCourt({world,vehicles}:{world:Journey;vehicles:boolean}){
 const winter=world.season==='Đông',build=useMemo(()=>(p:Pieces)=>court(p,winter),[winter]);
 const guards=useRef<Group>(null),bar=useRef<Group>(null),lamp=useRef<Group>(null),fleet=useRef<Group>(null);
 useFrame(()=>{
  const now=world.venueMinute,book=arrivalHistory.at(counter.read().book,world.timelineMinute);
  const jobs=book?.arrivals?.motorcade??[],local=(book?.now??0)+now%1;
  const event=weddingRun(world.estate,now);
  let open=0;
  const draw=(g:Group,time:number,side=false)=>{
   const car=carAt(time,side);
   g.visible=car.visible;
   if(!car.visible)return;
   g.position.set(car.x,.067,car.z);g.rotation.y=car.yaw;
   g.getObjectByName('coach-door')!.rotation.y=-1.13*car.door;
   if(!side)open=Math.max(open,clamp(Math.min(time+4,-time-1.43)*3.4));
  };
  let i=0;
  for(const job of jobs){
   const time=local-job.at;
   if(time>=-4&&time<6&&i<4)draw(fleet.current!.children[i++] as Group,time);
  }
  while(i<4)fleet.current!.children[i++].visible=false;
  const t=event?.time??16;
  draw(fleet.current!.children[4] as Group,t>36?t-40:t,true);
  draw(fleet.current!.children[5] as Group,t-34,true);
  bar.current!.rotation.z=open*1.45;
  guards.current!.children.forEach((g,id)=>{
   const state=guardAt(now,id);
   g.visible=state.visible;
   if(!state.visible)return;
   g.position.set(state.x,.104,state.z);g.rotation.y=state.yaw;
   if(state.duty)Object.assign(world.guard,{x:state.x,z:state.z,walking:false});
  });
  lamp.current!.visible=now>=1320||now<360;
 });
 return <group name="grand-forecourt">
  <SetPieces name="court-and-lodge" build={build}/>
  <mesh position={[0,3,14.01]} rotation={[Math.PI/2,0,0]} scale={[1,1,.39]}>
   <cylinderGeometry args={[3.08,3.08,11.93,24,1,true,Math.PI/2,Math.PI]}/><meshStandardMaterial color="#96cdd2" roughness={.18} transparent opacity={.31} side={DoubleSide} depthWrite={false}/>
  </mesh>
  {[8.17,9.78,11.31,12.83,14.37,15.9,17.43,18.96,19.91].map(z=>
   <mesh key={z} position={[0,3,z]} scale={[1,.39,1]}><torusGeometry args={[3.08,.064,6,28,Math.PI]}/><meshStandardMaterial color={gold}/></mesh>)}
  {[-1.57,0,1.57].map(x=><mesh key={x} position={[x,3+Math.sqrt(9.49-x*x)*.39,14.01]}><boxGeometry args={[.048,.054,11.95]}/><meshStandardMaterial color={gold}/></mesh>)}
  {[-1,1].map(k=><mesh key={k} position={[-15.46,1.58,24.5+1.12*k]}><boxGeometry args={[2.05,2.44,.054]}/><meshStandardMaterial transparent opacity={.35} color="#80acbf"/></mesh>)}
  <group ref={lamp}>
   <mesh position={[-15.46,2.57,24.5]}><sphereGeometry args={[.22,8,6]}/><meshBasicMaterial color="#ffefb4"/></mesh>
   <pointLight position={[-15.14,2.52,24.5]} color="#ffdf8a" intensity={9} distance={5}/>
  </group>
  <group ref={bar} position={[gate[0]-1.9,1.03,24.41]}>
   {Array.from({length:12},(_,i)=><mesh key={i} position={[.153+i*.302,0,0]}><boxGeometry args={[.304,.124,.095]}/><meshStandardMaterial color={i%2?'#bb3434':cream}/></mesh>)}
  </group>
  <group ref={guards}>{shifts.map((name,i)=><group key={name} scale={.86}>
    <Chibi role="security" animation={()=>({state:guardAt(world.venueMinute,i).duty?'WAVE':'WALK',speed:1})}/>
    <Label text={name} at={[0,2.19,0]} width={2.1} height={.36}/>
    {i===2&&<group position={[-.32,1.13,.27]} rotation={[-Math.PI/2-.22,0,0]}>
     <mesh><cylinderGeometry args={[.074,.08,.4,8]}/><meshStandardMaterial color={ink}/></mesh>
     <mesh position={[0,-1.63,0]}><cylinderGeometry args={[.06,.56,2.93,12,1,true]}/><meshBasicMaterial transparent opacity={.19} color="#ffedaa" depthWrite={false}/></mesh>
    </group>}
  </group>)}</group>
  <Label text="SÉCURITÉ" at={[-15.46,2.76,25.99]} width={2.55} height={.43}/>
  <group ref={fleet} visible={vehicles}>{Array.from({length:6},(_,i)=><group key={i}><Coach color={i>=4?'#ffead9':ink}/></group>)}</group>
  {benches.flatMap((_,i)=>[i,i+3].map(n=><Rest world={world} key={n} i={n}/>))}
  <Label text="ENTRANCE" at={[-12,.092,27.12]} rotation={[-Math.PI/2,0,0]} width={2.38} height={.62}/>
  <Label text="EXIT" at={[12,.092,27.4]} rotation={[-Math.PI/2,Math.PI,0]} width={2.38} height={.62}/>
  <Label text="HẬU CẦN" at={[-15.22,2.64,-21.29]} width={2.18} height={.38}/>
 </group>
}
