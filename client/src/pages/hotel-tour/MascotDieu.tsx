import {useLandingLanguage} from '../../i18n/LandingLanguageContext';
import {appendVoucher,mascotDraw,voucherKey} from './commerce/mascotRewards';
import {useFrame} from '@react-three/fiber';
import {Html} from '@react-three/drei';
import {useEffect,useRef,useState,useMemo} from 'react';
import {Group,MeshStandardMaterial,SphereGeometry,MathUtils} from 'three';
import {level,type Floor,type XYZ} from './building';
import {stairPath,stairStops,sampleStair} from './coreLayout';
import type {Journey} from './journey';

const fur='#8292a6',cream='#f4f0e9',pink='#f69da6',ink='#202333',gold='#ffb536';
const catName=(en:boolean)=>en?'Mom Bối’s beloved kitten “Điệu”':'Bé "Điệu" yêu dấu của mẹ Bối';
function Kitten({world}:{world:Journey}){
 const body=useRef<Group>(null),head=useRef<Group>(null),tail=useRef<Group>(null),feet=useRef<Group>(null);
 const eyes=useRef<Group>(null),bliss=useRef<Group>(null),hearts=useRef<Group>(null);
 const assets=useMemo(()=>({
   ball:new SphereGeometry(1,24,16),paints:new Map<string,MeshStandardMaterial>()
 }),[]);
 useEffect(()=>()=>{assets.ball.dispose();assets.paints.forEach(m=>m.dispose());},[assets]);
 function oval(x:number,y:number,z:number,w:number,h:number,d:number,color:string,roll=0){
  if(!assets.paints.has(color))assets.paints.set(color,new MeshStandardMaterial({color,roughness:color===gold?.27:.74,metalness:color===gold?.32:0}));
  return <mesh geometry={assets.ball} material={assets.paints.get(color)} position={[x,y,z]} scale={[w,h,d]} rotation={[0,0,roll]} dispose={null}/>;
 }
 useFrame((_,dt)=>{
  const c=world.cat,t=world.staffSeconds,fun=c.reaction>t,rest=c.rest&&!fun;
  if(!body.current)return;
  const f=Math.min(1,dt*10),loaf=rest?.78:1;
  body.current.scale.y+=(loaf-body.current.scale.y)*f;
  body.current.position.y=(rest?.014*Math.sin(2*t):.027*Math.abs(Math.sin(8*t)))+.012;
  head.current!.rotation.set(fun?(c.food?.39+.23*Math.sin(t*7):-.12):.035*Math.cos(t*2),.18*Math.sin(t*1.5),fun?.26*Math.sin(t*6):.035*Math.sin(t));
  eyes.current!.visible=!fun&&t%4>.095;bliss.current!.visible=!eyes.current!.visible;
  hearts.current!.visible=fun;hearts.current!.position.y=1.11+((3+t-c.reaction)%1)*.23;
  feet.current!.children.forEach((leg,j)=>{
    const stride=rest?0:Math.sin(t*8+(j===0||j===3?0:Math.PI));
    leg.rotation.x+=((rest?(j<2?-.83:.83):stride*.54)-leg.rotation.x)*f;
    leg.position.y=.3+Math.max(stride,0)*.05;
  });
  tail.current!.children.forEach((seg,i)=>{
    const a=i/11,sway=Math.sin(t*(fun?8:2.5)-a*2.4);
    const q=rest?a*2.45:a*1.56;
    seg.position.set(rest?.4*Math.sin(q):a*.22*sway,rest?.145:.24+.56*a*a,.02-.39*(rest?Math.cos(q):1)-.31*Math.sin(q));
    seg.rotation.x=rest?0:q;
  });
 });
 return <group ref={body}>
  {oval(0,.365,0,.32,.292,.47,fur)}
  {oval(0,.36,.275,.227,.256,.198,cream)}
  <group ref={feet}>{[-1,1].flatMap(k=>[-1,1].map(j=><group key={k+':'+j} position={[j*.154,.3,k*.226]}>
   {oval(0,-.076,0,.114,.177,.117,fur)}{oval(0,-.207,.029,.103,.084,.124,cream)}
  </group>))}</group>
  <group ref={tail}>{Array.from({length:12},(_,i)=><group key={i}>{oval(0,0,0,.076,.082,.083,i>9?'#69778e':fur)}</group>)}</group>
  {oval(0,.525,.284,.266,.086,.242,'#76243b')}
  {oval(0,.433,.535,.061,.065,.061,gold)}
  {oval(0,.415,.593,.023,.009,.008,ink)}
  <group ref={head} position={[0,.735,.32]}>
    {oval(0,0,0,.369,.314,.313,fur)}
    {[-1,1].map(k=><group key={k}>
      {oval(k*.217,.218,-.026,.111,.183,.086,fur,-k*.32)}
      {oval(k*.22,.247,.02,.073,.114,.061,'#f0b0b9',-k*.32)}
      {oval(k*.192,-.092,.141,.171,.15,.15,'#95a5b4')}
      {oval(k*.072,-.097,.271,.107,.077,.072,cream)}
      {[-1,0,1].map(j=><group key={j}>{oval(k*.263,-.105+j*.038,.293,.157,.005,.005,'#f4ebdf',k*j*.145)}</group>)}
    </group>)}
    <group ref={eyes}>{[-1,1].map(k=><group key={k} position={[k*.15,.022,.272]}>
      {oval(0,0,0,.085,.094,.057,'#d79336')}
      {oval(0,.008,.034,.065,.078,.038,ink)}
      {oval(-.017,.043,.067,.022,.022,.01,'#ffffff')}{oval(.022,-.018,.071,.009,.009,.006,'#ffffff')}
    </group>)}</group>
    <group ref={bliss}>{[-1,1].flatMap(k=>[-1,1].map(j=><group key={k+':'+j}>
      {oval(k*.15+j*.031,.014,.302,.046,.012,.01,ink,-j*.58)}
    </group>))}</group>
    {oval(0,-.055,.34,.042,.026,.022,pink)}{oval(0,-.072,.342,.023,.022,.019,pink)}
  </group>
  <group ref={hearts}>{[-1,1].map(k=><group key={k} position={[k*.223,k*.046,.32]}>
    {oval(-.025,.025,0,.044,.074,.023,'#ef4872',.62)}{oval(.025,.025,0,.044,.074,.023,'#ef4872',-.62)}
  </group>)}</group>
 </group>;
}
type Stop={floor:Floor,at:XYZ,wait:number};
const stops:Stop[]=[];
function add(f:Floor,x:number,z:number,wait=0,y=level(f).elevation){stops.push({floor:f,at:[x,y,z],wait});}
function flight(i:number,up:boolean){
 const f=stairStops[up?i:i+1].id;
 add(f,11.76,-9);const path=up?stairPath:stairPath.slice().reverse();
 for(const [x,z] of path){const s=sampleStair(i,x,z);add(s.floor,x,z,0,s.y);}
 add(stairStops[up?i+1:i].id,11.76,-9);
}
add(1,-6.7,-.18,51);add(1,-2,1.23);add(1,4.8,.42);add(1,5.7,-4);add(1,9.2,-5.95);add(1,9.2,-8.6);
flight(0,true);
const office=[ [9.24,-8.66],[9.24,-3.7],[5.1,-3.7],[5.1,3.38],[1.55,3.41],[-2.16,2.42],[-4.8,2.68] ];
for(const [x,z] of office)add(6,x,z);
stops.at(-1)!.wait=43;
for(const [x,z] of office.slice().reverse())add(6,x,z);
for(let i=1;i<6;i++)flight(i,true);
for(let i=5;i>=0;i--)flight(i,false);
add(1,9.2,-8.6);add(1,9.2,-5.95);add(1,5.7,-4);add(1,4.8,.42);add(1,-2,1.23);
const legs=stops.map((a,i)=>{
 const b=stops[(i+1)%stops.length],dx=b.at[0]-a.at[0],dz=b.at[2]-a.at[2];
 return {a,b,dx,dz,d:Math.max(.05,Math.hypot(dx,dz)/1.68)};
});
const cycle=legs.reduce((sum,l)=>sum+l.d+l.a.wait,0);
export function MascotDieu({world,floor}:{world:Journey;floor:Floor}){
 const {language}=useLandingLanguage();
 const root=useRef<Group>(null),[near,setNear]=useState(false);
 useFrame((_,dt)=>{
  if(!root.current)return;
  const c=world.cat,s=world.get(),g=root.current;
  let t=world.staffSeconds%cycle;
  for(const {a,b,dx,dz,d} of legs){
    if(t>=a.wait+d){t-=a.wait+d;continue;}
    const k=Math.max(0,(t-a.wait)/d);
    c.x=a.at[0]+dx*k;c.z=a.at[2]+dz*k;c.floor=k<.5?a.floor:b.floor;c.rest=t<a.wait;
    g.visible=c.floor===floor;g.position.set(c.x,MathUtils.lerp(a.at[1],b.at[1],k)-level(floor).elevation,c.z);
    const angle=c.rest&&floor===1?1.14:c.rest?.44:Math.atan2(dx,dz);
    const delta=angle-g.rotation.y;g.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*10);
    const close=!world.tour&&g.visible&&!s.observation&&!s.panel&&!s.surface&&s.stage!=='cabin'&&s.floor===floor&&Math.hypot(world.actor.at[0]-c.x,world.actor.at[1]-c.z)<=2.5;
    if(close!==near)setNear(close);
    break;
  }
 });
 return <group name="mascot/Điệu" ref={root}><Kitten world={world}/>
  {near&&!world.tour&&<Html center position={[0,1.53,0]} zIndexRange={[34,26]} pointerEvents="none"><strong className="dieu-name">{catName(language==='en')}</strong></Html>}
 </group>
}
function meow(food:boolean){
 if(!window.AudioContext)return;
 try{
  const audio=new AudioContext(),t=audio.currentTime;
  const osc=audio.createOscillator(),gain=audio.createGain();
  osc.type='triangle';osc.frequency.setValueAtTime(food?87:485,t);
  osc.frequency.exponentialRampToValueAtTime(food?126:827,t+.15);
  osc.frequency.exponentialRampToValueAtTime(food?78:412,t+.57);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.042,t+.06);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.63);
  osc.connect(gain).connect(audio.destination);osc.onended=()=>void audio.close();osc.start();osc.stop(t+.66);
 }catch{/* The visual reaction also works when audio is unavailable. */}
}
export function CatActions({world}:{world:Journey}){
 const [near,setNear]=useState(false),[note,say]=useState('');
 const last=useRef(-10);
 const [codes,save]=useState<string[]>([]);
 const key=voucherKey(!!world.get().management);
 const en=useLandingLanguage().language==='en';
 useEffect(()=>{say('');last.current=-10},[key]);
 useEffect(()=>{say('')},[en]);
 useEffect(()=>{
  try{save(JSON.parse(sessionStorage.getItem(key)??'[]').map((x:{code:string})=>x.code))}catch{save([])}
 },[key]);
 useEffect(()=>{
  const id=setInterval(()=>{
   const c=world.cat,s=world.get();
   const close=!s.observation&&s.stage!=='cabin'&&!s.surface&&!s.panel&&s.floor===c.floor&&Math.hypot(world.actor.at[0]-c.x,world.actor.at[1]-c.z)<=2.5;
   setNear(close);if(!close)say('');
  },240);
  return ()=>clearInterval(id);
 },[world]);
 function play(food:boolean){
  const draw=mascotDraw(world.staffSeconds,last.current);
  if(draw==='cooldown'||world.tour)return;
  meow(food);last.current=world.staffSeconds;world.cat.reaction=world.staffSeconds+3;world.cat.food=food;
  if(draw==='voucher'){
   try{
    const saved=appendVoucher(JSON.parse(sessionStorage.getItem(key)??'[]'),food,world.staffSeconds);
    sessionStorage.setItem(key,JSON.stringify(saved));
    save(saved.map(v=>v.code));
    say((en?'Điệu gave you a 10% service voucher · ':'Điệu tặng bạn voucher dịch vụ 10% · ')+saved.at(-1)!.code);
   }catch{say(en?'Unable to save the voucher.':'Không thể lưu voucher trong trình duyệt.');}
  }else if(food)say(en?'Điệu loves the treat!':'Điệu đang ăn ngon lành!');
  else say(en?'Điệu nuzzles your hand!':'Điệu dụi đầu vào tay bạn!');
 }
 return near?<div className="sim-access-note dieu-actions">
  <strong>{catName(en)}</strong>
  <button onClick={()=>play(false)}>{en?'Pet Điệu':'Vuốt ve'}</button>
  <button onClick={()=>play(true)}>{en?'Feed Điệu':'Cho mèo ăn'}</button>
  <span role="status">{note}</span>
  {codes.length>0&&<details><summary>{en?'Your vouchers':'Voucher của bạn'} ({codes.length})</summary>
   {codes.map(code=><div key={code}>{code} · 10%</div>)}
  </details>}
 </div>:null;
}
