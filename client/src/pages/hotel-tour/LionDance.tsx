import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {SetPieces,type Pieces} from './SetPieces';
import {lionPosition} from './festival';

const red='#DC2626',amber='#F59E0B',white='#fff6df',ink='#231b29',jade='#10786d';
function head(p:Pieces,c:string){
 p.add('leaf',[0,0,0],[1.03,.79,.83],c);
 p.add('cone',[0,.42,-.08],[.18,.37,.18],amber);
 for(const s of [-1,1]){
  p.add('leaf',[s*.48,.16,-.07],[.26,.36,.18],c,[0,0,-s*.73]);
  p.add('leaf',[s*.22,.12,.31],[.41,.41,.18],white);
  p.add('leaf',[s*.22,.12,.4],[.34,.34,.1],amber);
  p.add('leaf',[s*.14,-.09,.44],[.31,.14,.21],c);
  p.ball(s*.11,-.07,.55,.071,ink);
  for(let j=0;j<8;j++){
   const t=j*.32;
   p.ball(s*(.24+.24*Math.cos(t)),.09+.3*Math.sin(t),.31,.113,white);
   p.add('leaf',[s*(.28+.029*j),-.17,-.14+.068*j],[.085,.43,.13],j%2?white:amber);
  }
 }
 p.ball(0,.35,.29,.19,jade);p.ball(0,.36,.37,.092,amber,true);
 p.add('leaf',[0,-.21,.35],[.77,.16,.35],ink);
 for(let i=-3;i<=3;i++)p.ball(i*.085,-.225,.495,.09,white);
}
function eyes(p:Pieces){
 for(const s of [-1,1]){
  p.add('leaf',[s*.22,0,0],[.245,.26,.11],ink);
  p.ball(s*.22+.047,.049,.049,.078,white,true);
 }
}
function beard(p:Pieces){
 p.add('leaf',[0,0,.19],[.76,.16,.42],red);
 for(let j=-4;j<=4;j++)p.add('leaf',[j*.069,-.17,.33],[.066,.45-.068*Math.abs(j),.066],white);
}
function musicians(p:Pieces){
 for(const s of [-1,1]){
  const x=s*4.14,z=13.21;
  p.add('drum',[x,1.49,z],[.075,2.96,.075],amber);
  p.add('box',[x,2.27,z],[.56,1.56,.072],red);
  for(let j=0;j<3;j++)p.add('box',[x,1.83+j*.43,z+.05],[.27,.27,.045],amber,[0,0,.785]);
  p.ball(x,3.12,z,.37,red);p.ball(x,3.31,z,.1,amber,true);
  for(let j=0;j<2;j++){
   const u=x+s*(.58+j*.96);
   p.add('leaf',[u,.81,z],[.62,.93,.52],red);
   p.ball(u,1.39,z,.51,'#f5be86');
   p.add('drum',[u,1.58,z],[.54,.11,.54],amber);
   for(const k of [-1,1]){
    p.ball(u+k*.09,1.41,z+.227,.054,ink);
    p.add('box',[u+k*.15,.32,z],[.19,.49,.23],ink);
    p.add('box',[u+k*.29,.99,z+.12],[.14,.19,.48],amber);
   }
   if(!j){
    p.add('drum',[u,.72,z+.82],[.87,.76,.87],red);
    for(const h of [.34,1.1])p.add('drum',[u,h,z+.82],[.93,.09,.93],amber);
    for(let k=0;k<10;k++)p.ball(u+.453*Math.cos(k*.63),.98,z+.82+.453*Math.sin(k*.63),.067,white);
   }else{
    p.add('drum',[u,1.02,z+.64],[.78,.09,.78],amber,[Math.PI/2,0,0]);
    p.ball(u,1.02,z+.68,.24,'#b77626');
   }
  }
 }
}
function deity(p:Pieces){
 p.add('leaf',[0,.57,0],[.9,1.09,.78],amber);
 p.add('leaf',[0,.66,.21],[.69,.73,.57],'#ffce93');
 p.ball(0,1.31,0,.89,'#f4af77');
 p.add('leaf',[0,1.61,-.06],[.91,.39,.86],red);
 p.ball(0,1.8,0,.14,amber,true);
 for(const s of [-1,1]){
  p.add('leaf',[s*.159,1.36,.395],[.12,.042,.043],ink,[0,0,-s*.22]);
  p.ball(s*.23,1.24,.34,.135,'#f27951');
  p.ball(s*.4,1.24,0,.21,'#ffca8e');
  p.add('leaf',[s*.19,.14,.07],[.28,.18,.41],ink);
 }
 p.add('leaf',[0,1.14,.407],[.26,.104,.05],red);
 p.ball(.4,.86,.24,.24,'#ffca8e');
}
function fan(p:Pieces){
 p.add('box',[0,.27,0],[.049,.58,.048],amber);
 for(let j=-4;j<=4;j++)p.add('leaf',[j*.048,.56-.013*j*j,0],[.115,.44,.071],j%2?white:'#eed090',[0,0,-j*.22]);
}
function Lion({side,clock}:{side:number;clock:{current:number}}){
 const body=useRef<Group>(null),c=side<0?red:amber;
 const build=useMemo(()=>(p:Pieces)=>head(p,c),[c]);
 useFrame(()=>{
  const t=clock.current,a=t*4.1+side,g=body.current!,pose=lionPosition(side,t);
  g.position.set(pose.x,.12,pose.z);g.rotation.y=-side*.21+.22*Math.sin(a*.53);
  const [mask,...folds]=g.children;
  mask.position.set(0,1.28+.29*Math.sin(a)+.21*Math.max(0,Math.sin(a*.31)),.38);
  mask.rotation.set(.19*Math.cos(a),.32*Math.sin(a*.61),.14*Math.cos(a*.7));
  mask.children[1].scale.y=.08+.92*Math.min(1,Math.abs(Math.sin(a*.38))*9);
  mask.children[2].rotation.x=.32+.3*Math.sin(a*2);
  folds.forEach((f,i)=>{
   if(i<5){f.position.y=.88+.13*Math.sin(a-i*.57)+.06*(4-i);return}
   f.position.y=.29+.14*Math.max(0,Math.sin(a+i*Math.PI));f.rotation.x=.31*Math.sin(a+i*Math.PI);
  });
 });
 return <group ref={body}>
  <group><SetPieces name="lion" build={build}/><group position={[0,.12,.47]}><SetPieces name="eyes" build={eyes}/></group>
   <group position={[0,-.32,.11]}><SetPieces name="jaw" build={beard}/></group></group>
  {Array.from({length:5},(_,i)=><mesh key={i} position-z={.14-i*.218}><sphereGeometry args={[.39,9,7]}/><meshStandardMaterial color={i%2?white:c}/></mesh>)}
  {[-1,1].flatMap(s=>[.1,-.65].map(z=><mesh key={s+':'+z} position={[s*.186,.29,z]}><capsuleGeometry args={[.135,.34,3,6]}/><meshStandardMaterial color={c}/></mesh>))}
 </group>;
}
export function LionDance({clock}:{clock:{current:number}}){
 const guide=useRef<Group>(null),sticks=useRef<Group>(null);
 useFrame(()=>{
  const t=clock.current,g=guide.current!;
  g.rotation.y=.26+.29*Math.sin(t*2);g.rotation.z=.12*Math.cos(t*4);
  g.children[1].rotation.z=-.71+.62*Math.sin(t*6);
  sticks.current!.children.forEach((o,i)=>{o.rotation.x=.54+.6*Math.cos(t*8+i*Math.PI)});
 });
 return <group name="spring-court">
  <SetPieces build={musicians} name="drums-and-gongs"/>
  <group ref={sticks}>{[-1,1].flatMap(s=>[-1,1].map(k=><group key={s+':'+k} position={[s*4.72+k*.24,1.09,13.59]}>
   <mesh position-z={.29}><boxGeometry args={[.045,.05,.63]}/><meshStandardMaterial color={white}/></mesh>
  </group>))}</group>
  <group position={[-1.96,.12,15.91]} ref={guide}><SetPieces name="Ông Địa" build={deity}/><group position={[.4,.86,.24]}><SetPieces name="fan" build={fan}/></group></group>
  <Lion side={-1} clock={clock}/><Lion side={1} clock={clock}/>
 </group>
}
