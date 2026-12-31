import {useLayoutEffect,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {bridalCare} from './hospitalityRoutes';
import {stageDecks,tableSites} from './estate';
import {Chibi,Orb,SoftBox,Tube,guestFabrics} from './Shapes';
import {SetPieces,type Pieces} from './SetPieces';
import type {Journey} from './journey';

const gold='#d9a856',silk='#fff5e6',rose='#a03a55',navy='#263448',steel='#93a9b4';
export function halls(p:Pieces){
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,col=silk)=>p.add('box',[x,y,z],[w,h,d],col);
 const round=(x:number,y:number,z:number,d:number,h:number,col=gold)=>p.add('drum',[x,y,z],[d,h,d],col);
 function flower(x:number,y:number,z:number){
  p.ball(x,y,z,.32,'#3c7059');
  for(let i=0;i<6;i++)p.ball(x+.16*Math.sin(i),y+.12*Math.cos(i*2),z+.15*Math.cos(i),.22,[silk,rose,'#ffbeb9'][i%3]);
 }
 for(const {x,z} of tableSites){
  round(x,.37,z,1.06,.74,silk);round(x,.74,z,1.22,.06,gold);round(x,.79,z,1.21,.05,silk);
  round(x,.91,z,.13,.28);flower(x,1.13,z);
  for(const k of [-1,1]){
   round(x+k*.36,.83,z,.24,.03,'#dec58f');
   round(x+k*.65,.26,z-.34,.44,.49,rose);
   box(x+k*.65,.64,z-.53,.42,.58,.095,gold);
  }
 }
 for(const sign of [-1,1]){
  const x=sign*5.78;
  box(x,.027,-.92,11.5,.04,13.05,'#dcc4af');
  box(x,.057,-2.9,2.01,.036,9.1,gold);box(x,.084,-2.9,1.86,.035,9.1,sign<0?rose:'#215451');
  for(const k of [-1,1]){
   box(x+k*3.53,.88,-7.44,4.5,1.76,.12);
   box(x+k*1.25,1.35,-7.44,.18,2.7,.27,gold);
   box(x+k*5.78,.85,-.93,.12,1.7,13.05);
   for(let j=0;j<6;j++){
    const z=-6.77+j*1.53,u=x+k*1.07;
    round(u,.47,z,.09,.93);round(u,.14,z,.27,.16);
    flower(u,.96,z);round(u,.36,z+.35,.13,.58,silk);p.ball(u,.73,z+.35,.13,'#ffcc73',true);
   }
  }
  box(x,2.71,-7.44,2.74,.24,.26,gold);
  // Rear work bays are reachable from both wings without crossing the ceremony.
  box(x,.046,4.72,11.35,.045,1.79,sign<0?'#c0cbc9':'#d7bda8');
  if(sign<0){
   box(x,.48,5.16,4.84,.9,.65,steel);box(x,.96,5.16,4.9,.06,.7,'#deecec');
   for(const k of [-1,1]){
    box(x+k*3.42,1.08,5.16,1.2,2.1,.71,steel);
    for(let j=0;j<5;j++)box(x+k*3.42,.4+j*.33,4.8,1.06,.16,.05,navy);
    for(let j=0;j<5;j++)round(x+k*1.65,1+j*.04,5.1,.4,.03,silk);
   }
   for(let i=0;i<3;i++)round(x,.21+i*.36,5.09,.7,.045);
   for(const k of [-1,1])round(x+k*.32,.56,5.09,.049,.77);
  }else{
   box(x,.4,5.17,2.38,.69,.75,rose);box(x,.93,5.48,2.38,.88,.14,rose);
   for(const k of [-1,1]){
    const u=x+2.26*k;
    box(u,.85,5.13,1.44,.13,.59,gold);box(u,1.66,5.39,1.25,1.34,.1,'#aed5de');
    for(let i=0;i<5;i++)for(const j of [-1,1])p.ball(u+j*.59,1.12+i*.26,5.29,.104,'#fff0b8',true);
    round(x+k*3.65,1.21,5.28,.05,2.4);
    p.add('cone',[x+k*3.65,.89,5.18],[.79,1.67,.56],silk);
    box(x+k*3.65,1.71,5.19,.35,.77,.31,silk);
   }
  }
  const {front,back,width}=stageDecks[sign===1?1:0];
  for(let i=0;i<3;i++){
   box(x,.08+i*.15,(front+back)/2+i*.11,width-i*.21,.16,back-front-i*.22,i===1?'#e7d9d0':silk);
   box(x,.11+i*.15,front+i*.22,width-i*.21,.037,.047,gold);
  }
  for(let i=-12;i<=12;i++)round(x+i*.34,1.89,back,.34,3.02,i%2?'#e6b39e':silk);
  for(let i=0;i<=24;i++){
   const a=i*Math.PI/24;
   flower(x+1.56*Math.cos(a),1.05+2.09*Math.sin(a),3.43);
  }
  for(const k of [-1,1])round(x+k*1.56,.83,3.43,.17,.96);
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12,u=x+Math.cos(a)*.81,z=1.22+Math.sin(a)*.81;
   const h=.36+(i%3)*.14;round(u,3.31,z,.036,h);p.ball(u,3.31-h/2,z,.14,'#ffdf92',true);
  }
  for(let k=0;k<6;k++)p.add("box",[x,3.64,1.22],[1.69,.045,.035],gold,[0,k*Math.PI/6,0]);round(x,3.25,1.22,.17,.84);p.ball(x,2.84,1.22,.34,silk,true);
  round(x-1.83,.85,2.43,.96,.81,rose);
  for(let i=0;i<5;i++){round(x-1.83,1.32+i*.19,2.43,.8-i*.12,.2,silk);round(x-1.83,1.27+i*.19,2.43,.81-i*.12,.028);}
  flower(x-1.83,2.22,2.43);
  round(x+1.83,.57,2.27,1.04,.26,navy);round(x+1.83,.72,2.27,1.13,.06);
  for(let l=0;l<4;l++)for(let i=0;i<4-l;i++)for(let j=0;j<4-l;j++){
   const u=x+1.83+(i-(3-l)/2)*.186,z=2.27+(j-(3-l)/2)*.186,y=.76+l*.125;
   round(u,y,z,.036,.085,silk);round(u,y+.067,z,.158,.064,'#e2f5ee');round(u,y+.099,z,.158,.013);
  }
  box(x+3.46,.78,2.18,.8,.71,.52,navy);box(x+3.46,1.16,2.18,.91,.075,.62,gold);
  box(x-3.24,1.2,2.38,1.7,.2,.67,navy);
  for(let n=0;n<16;n++)box(x-4+n*.1,1.33,2.21,.093,.05,.33,n%3?silk:navy);
  for(const k of [-1,1])box(x-3.24+k*.77,.82,2.38,.11,.8,.46,navy);
 }
 // Catering and dressing rooms on the service side of the two halls.
 box(-9,.5,-16,3.6,1,1.52,steel);box(-9,1.04,-16,3.68,.08,1.58,'#deecec');
 for(let n=0;n<5;n++){
  const x=-11.25+1.41*n;
  box(x,1.17,-19,1.38,2.34,.9,steel);box(x,1.22,-18.52,1.12,1.64,.06,navy);
  for(let j=0;j<4;j++)box(x,.65+j*.37,-18.47,1.02,.046,.07,gold);
  round(-10.38+n*.69,1.14,-16,.49,.11,silk);
 }
 for(const z of [-14,-16]){
  for(const y of [.25,.62,1])box(-11.6,y,z,1.23,.08,.81,steel);
  for(const k of [-1,1]){box(-11.6+k*.56,.56,z,.06,1,.82,steel);p.ball(-11.6+k*.56,.12,z,.22,navy);}
 }
 box(0,.47,-18.6,5,.93,1.17,silk);
 box(0,.956,-18.6,5.07,.064,1.21,gold);
 box(0,1.006,-18.6,5.09,.065,1.23,'#fffbf2');
 for(const x of [-2.16,0,2.16]){round(x,1.22,-18.6,.18,.42,gold);flower(x,1.57,-18.6);}
 for(const x of [-1.47,1.47]){
  for(let j=0;j<5;j++){
   const u=x-.52+.245*j;
   p.ball(u,2.65,-18.86,.094,'#ffda92',true);
   round(u,1.13,-18.32,.14,.17,j%2?rose:'#a0cad7');round(u,1.25,-18.32,.067,.084,gold);
  }
  box(x,1.12,-18.66,.56,.15,.29,rose);
  box(x,1.2,-18.66,.58,.04,.31,gold);
  for(let k=0;k<14;k++)box(x-.24+k*.034,1.055,-18.09,.014,.033,.16,navy);
  box(x,1.052,-18.012,.6,.04,.042,navy);
 }
 for(const x of [-1.5,0,1.5]){
  box(x,1.87,-19,1.39,1.7,.095,gold);box(x,1.87,-18.94,1.28,1.59,.08,'#bfe4ec');
  for(const k of [-1,1])for(let n=0;n<6;n++)p.ball(x+k*.59,1.18+n*.27,-18.89,.11,'#fff0b8',true);
  round(x,.29,-17.64,.49,.58,gold);round(x,.54,-17.64,.68,.15,rose);
 }
 box(-2.7,.38,-15,1.22,.74,4,rose);box(-3.24,.93,-15,.23,.8,4,rose);
 box(3.45,2.44,-15,.1,.1,4,gold);
 for(const z of [-16.9,-13.1])box(3.45,1.2,z,.09,2.4,.09,gold);
 for(const z of [-16.2,-15,-13.8]){
  p.add('cone',[3.45,.89,z],[1.04,1.78,1.03],silk);
  box(3.45,1.65,z,.31,.75,.57,silk);box(3.45,2.22,z,.058,.49,.06,gold);
 }
}

function diners(p:Pieces){
 tableSites.forEach(({x,z},i)=>{
  for(const k of [-1,1]){
   const u=x+k*.65,v=z-.34,fabric=guestFabrics[(i+(k>0?3:0))%8];
   p.add('ball',[u,.76,v],[.42,.65,.37],fabric);
   p.add('ball',[u,1.17,v],[.52,.5,.46],i%3?'#edba97':'#be8159');
   p.add('ball',[u,1.26,v-.075],[.54,.43,.43],i%2?'#402937':'#703727');
   if(i%2)p.ball(u,1.46,v-.13,.17,'#402937');
   else p.add('box',[u,.93,v+.17],[.1,.17,.05],silk);
  }
 });
}
function hands(p:Pieces,side:number){
 for(const {x,z} of tableSites)for(const k of [-1,1]){
  const u=x+k*.65;
  p.ball(u+side*.077,.99,z-.06,.14,'#ffc5a3');
  if(k>0&&side===1)p.add('drum',[u,1.12,z-.06],[.088,.2,.088],gold);
 }
}
const left=(p:Pieces)=>hands(p,-1),right=(p:Pieces)=>hands(p,1);
export function Invited(){
 const group=useRef<Group>(null);
 useFrame(({clock})=>{
  if(!group.current)return;
  group.current.position.y=.084*Math.sin(clock.elapsedTime*4);
  group.current.children.forEach((hand,i)=>hand.position.x=(i?1:-1)*.056*(1+Math.sin(clock.elapsedTime*14)));
 });
 return <><SetPieces name="invited" build={diners}/><group ref={group}><SetPieces name="toast" build={left}/><SetPieces name="applause" build={right}/></group></>;
}

export const ceremonyTargets=new WeakMap<Journey,Map<number,Group>>();
export function Ceremony({world,side}:{world:Journey;side:number}){
 const bouquet=useRef<Group>(null),group=useRef<Group>(null),ring=useRef<Group>(null),bottle=useRef<Group>(null),flow=useRef<Group>(null);
 useLayoutEffect(()=>{
  const targets=ceremonyTargets.get(world)??new Map<number,Group>();
  ceremonyTargets.set(world,targets);
  const hall=side===1?1:0;
  targets.set(hall,group.current!);
  return ()=>{targets.delete(hall);};
 },[side,world]);
 const step=useRef({minute:-1,fraction:0,walking:false,t:0});
 useFrame((_,dt)=>{
  const a=world.estate,g=group.current;if(!g||!a)return;
  const hall=side===1?1:0;
  const event=a.weddings.find(w=>w.hall===(side===1?1:0)&&w.status==='Khai tiệc');
  if(!event||bridalCare(a,world.venueMinute)?.hall===hall){g.visible=false;return;}
  const s=step.current;
  if(a.minute!==s.minute){s.minute=a.minute;s.fraction=0;}
  s.fraction=Math.min(.999,s.fraction+dt*world.visitRate*.5);
  const t=s.t=event.affected?0:a.minute-event.start+s.fraction;
  const march=Math.min(1,t/7),move=Math.max(0,Math.min(1,(t-10)/2));
  const z=-7.12+9.98*march;
  g.visible=true;g.position.set(side*5.78+move*1.83,.083+.37*Math.max(0,Math.min(1,(z-1.49)/.5)),z);
  s.walking=!event.affected&&(t<7||t>=10&&t<12);
  for(let j=0;j<2;j++)g.children[j].rotation.y=t<7?0:t<10?(j?-1:1)*Math.PI/2:t<12?Math.PI/2:Math.PI;
  bouquet.current!.visible=t<7;
  ring.current!.visible=t>=7.2&&t<10;
  ring.current!.position.y=.78+.09*Math.sin(s.fraction*Math.PI);
  bottle.current!.visible=t>=12&&t<17;
  bottle.current!.rotation.z=-.5-Math.min(1,t-12)*1.28;
  flow.current!.visible=t>=13&&t<17;
  flow.current!.scale.y=.87+.13*Math.sin(t*36);
 });
 return <>
 <group ref={group} visible={false}>
  {(['bride','groom'] as const).map((role,j)=><group key={role} position={[j?.39:-.39,0,0]} scale={.79}>
    <Chibi role="guest" shadow={false} ceremony={role} ritual={()=>step.current.t} styleId={j?6:1} animation={()=>({state:step.current.walking?'WALK':'TALK',speed:.84})}/>
    {!j&&<group ref={bouquet} position={[.2,1,.47]}><Tube at={[0,-.14,0]} size={[.088,.4,.09]} color="#447356"/>
    {[0,1,2,3,4].map(n=><Orb key={n} at={[Math.sin(n)*.13,0,Math.cos(n)*.13]} size={[.19,.19,.19]} color={n%2?rose:silk}/>)}</group>}
  </group>)}
  <group ref={ring}><mesh><torusGeometry args={[.077,.022,8,18]}/><meshStandardMaterial color={gold}/></mesh>
    {[-1,1].map(k=><Orb key={k} at={[k*.15,0,0]} size={[.27,.12,.12]} color="#ecb893"/>)}</group>
  <group position={[-.095,.986,-.241]} rotation={[0,.94,0]} ref={bottle}>
    <Orb at={[.012,-.09,0]} size={[.25,.14,.17]} color="#efbd99"/>
    <Orb at={[-.012,.09,0]} size={[.25,.14,.17]} color="#dda079"/><Tube at={[0,0,0]} size={[.17,.51,.17]} color="#17483e"/>
   <Tube at={[0,.32,0]} size={[.078,.22,.078]} color={gold}/></group>
  <group ref={flow} position={[0,.79,-.59]}><Tube at={[.076,.061,0]} rotation={[0,0,-.944]} size={[.03,.204,.03]} color={gold}/>
    {[-1,1].map(k=><Tube key={k} at={[k*.09,-.15,0]} size={[.021,.33,.021]} color={gold} rotation={[0,0,k*.35]}/>)}</group>
 </group>
 {[3.46,-3.74,-2.99].map(x=><group key={x} position={[side*5.78+x,.47,2.98]} scale={.82} rotation={[0,Math.PI,0]}>
  <Chibi role="guest" shadow={false} styleId={6} animation={()=>({state:x>0?'TALK':'TAKE_NOTES'})}/>
  {x>0&&<SoftBox at={[.21,1.23,.44]} size={[.09,.4,.1]} color={navy}/>}
 </group>)}
 </>;
}
