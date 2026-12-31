import {useContext,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,MathUtils} from 'three';
import {SeasonScope,SetPieces,type Pieces} from './SetPieces';
import type {Season} from './estate';
import {SeasonModel} from './SeasonModel';
import {Label} from './BuildingInterior';
import {greenhouse,teaTables} from './roofPlan';
import type {Journey} from './journey';

const [cx,cz,width,depth]=greenhouse;
const a=width/2,b=depth/2,door=1.12;
const bronze='#926638',brass='#deaf63',jade='#185450',pearl='#ffeed1';
const plants={'Xuân':'spring','Hạ':'summer','Thu':'autumn','Đông':'winter'};
const heaters=[[-a+.34,0],[a-.34,0],...[-1,1].flatMap(k=>[7.54,10.55].map(z=>[k*11.66-cx,z-cz]))];
function frame(p:Pieces){
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,color=jade)=>p.add('box',[x,y,z],[w,h,d],color);
 box(0,.023,0,width,.046,depth,'#cfaa7a');
 box(0,.05,0,1.82,.008,depth,'#f6e2b5');
 for(const s of [-1,1]){
  box(s*.83,.056,0,.038,.008,depth,bronze);
  box(s*a,2.65,0,.076,.09,depth,brass);
  box(s*a,.13,0,.08,.17,depth);
  for(const z of [-1.66,0,1.66])box(s*a,1.34,z,.07,2.68,.07);
 }
 const pitch=Math.atan(.72/b);
 for(const x of [-a,-3.42,-door,door,3.42,a]){
  for(const s of [-1,1]){
   box(x,1.35,s*b,.068,2.7,.068);
   box(x,.28,s*b,.112,.56,.11,brass);
   p.add('box',[x,3.01,s*b/2],[.068,.07,Math.hypot(b,.72)],jade,[-s*pitch,0,0]);
   if(Math.abs(x)===3.42){
    box(x,2.66,s*1.64,.026,.71,.026,brass);
    p.ball(x,2.3,s*1.64,.23,'#ffe4ad',true);
   }
  }
 }
 box(0,3.38,0,width+.12,.086,.094,brass);
 for(const s of [-1,1]){
  box(0,2.65,s*b,width,.11,.085,brass);
  for(const k of [-1,1])box(s*(a+door)/2,.12,b*k,a-door,.14,.08);
 }
 box(0,.12,-b,2*door,.14,.08);
 for(let i=0;i<20;i++){
  const theta=(i+.5)*Math.PI/20;
  p.add('box',[door*Math.cos(theta),1.91+.71*Math.sin(theta),b+.04],[.179,.061,.07],brass,[0,0,Math.atan2(.71*Math.cos(theta),-door*Math.sin(theta))]);
 }
}
function planting(p:Pieces,season:Season){
 const winter=season==='Đông',spring=season==='Xuân',summer=season==='Hạ';
 p.add('drum',[0,.19,0],[.56,.38,.56],jade);
 p.add('drum',[0,.37,0],[.61,.06,.61],brass);
 p.add('drum',[0,.86,0],[.074,1,.074],bronze);
 if(winter){
  for(let i=0;i<3;i++)p.add('cone',[0,.83+i*.32,0],[1-i*.19,.82,1-i*.19],'#146447');
  for(let i=0;i<23;i++){
   const r=.5-i*.016;p.ball(r*Math.cos(i),.57+i*.05,r*Math.sin(i),.058,'#ffcb6b',true);
  }
  p.add('star',[0,1.96,0],[.25,.25,.25],brass);
 }else for(let i=0;i<11;i++){
  const a=i*2.4,s=Math.sin(a),c=Math.cos(a),y=1.04+(i%4)*.17;
  p.add('drum',[s*.12,y-.15,c*.12],[.036,.42,.036],bronze,[c*.68,0,-s*.68]);
  p.add('leaf',[s*.26,y+.04,c*.26],summer?[.17,.12,.66]:[.47,.49,.46],
    summer?i%2?'#197357':'#104938':spring?i%2?'#ffbad1':'#fae298':i%2?'#b53f23':'#f99626',[.4,a,0]);
  if(spring)p.ball(s*.46,y,c*.46,.105,'#fff3e4');
  if(summer)p.add('leaf',[s*.21,.52,c*.21],[.11,.099,.45],'#6ca653',[-.45,a,0]);
 }
}
function teaSetting(p:Pieces,x:number,z:number,winter:boolean,autumn:boolean){
 const disk=(dx:number,y:number,dz:number,w:number,h:number,c:string)=>p.add('drum',[x+dx,y,z+dz],[w,h,w],c);
 disk(0,.057,0,2.68,.012,'#ab7652');
 disk(0,.066,0,2.58,.009,'#e5c492');
 disk(0,.19,0,.52,.25,bronze);disk(0,.5,0,.13,.56,brass);
 disk(0,.785,0,1.34,.085,brass);disk(0,.838,0,1.31,.035,pearl);
 for(const s of [-1,1]){
  const dx=s*.96;
  disk(dx,.27,0,.12,.42,brass);
  disk(dx,.45,0,.56,.15,jade);
  p.add('box',[x+dx+s*.236,.72,z],[.1,.63,.58],jade,[0,0,-s*.1]);
  disk(s*.46,.87,0,.217,.024,brass);
  disk(s*.46,.93,0,.139,.106,pearl);
  disk(s*.46,.988,0,.113,.008,'#914b28');
 }
 disk(0,.97,-.21,.035,.29,brass);
 for(let j=0;j<3;j++){
  disk(0,.89+.147*j,-.21,.46-.086*j,.027,pearl);
  for(const s of [-1,1])disk(s*.084,.95+.147*j,-.21,.122,.08,j===1?'#b5704c':'#f6c374');
 }
 p.ball(x-.17,.963,z+.234,.235,pearl);
 disk(-.17,1.082,.234,.13,.031,brass);
 p.add('drum',[x-.318,.989,z+.234],[.07,.207,.07],pearl,[0,0,.91]);
 disk(.237,.904,.232,.14,.1,brass);
 p.add('light',[x+.237,1.04,z+.232],[.139,.18,.139],winter?'#ffb032':'#ffe0a3');
 if(autumn)p.ball(x+.237,1.147,z+.232,.07,'#ff8421',true);
}
function fittings(p:Pieces,s:Season,overview:boolean){
 const summer=s==='Hạ',winter=s==='Đông',spring=s==='Xuân';
 for(const [x,z] of teaTables.slice(overview?0:1))teaSetting(p,x-cx,z-cz,winter,s==='Thu');
 if(!overview){
  const [x,z]=teaTables[0];
  p.add('drum',[x-cx+.54,.822,z-cz-.19],[.14,.145,.14],brass);
  p.add('light',[x-cx+.54,.99,z-cz-.19],[.19,.19,.19],winter?'#ffb734':'#ffe3b2');
 }
 for(const k of [-1,1]){
  if(winter){
   p.add('box',[k*(a+door)/2,.214,b+.081],[a-door,.07,.217],'#fffafa');
   p.add('box',[k*4.13,.21,b-.53],[.36,.31,.36],'#b62435');
   p.add('box',[k*4.13,.22,b-.53],[.064,.33,.38],brass);
  }
  for(let j=0;j<2;j++){
   const x=k*(2.3+j*2.12);
   if(spring)p.add('leaf',[x,2.39,b+.11],[.24,.39,.24],'#fd9c8b');
   p.add('drum',[x,.26,-b+.26],[.52,.41,.48],bronze);
   for(let i=0;i<6;i++)p.ball(x+.19*Math.sin(i),.53,-b+.26+.149*Math.cos(i),.19,
    spring?'#f5adcf':summer?'#3d8855':winter?'#c92f39':i%2?'#f29231':'#bd501f');
  }
 }
 if(winter)for(let i=0;i<19;i++)p.ball(.27*Math.cos(i*.331),2.5+.27*Math.sin(i*.331),b+.127,.128,i%3?'#245a35':'#c13c2b');
 for(const [x,z] of heaters){
  p.add('drum',[x,.065,z],[.38,.13,.38],bronze);
  p.add('drum',[x,1,z],[.076,2,.076],brass);
  p.add(winter||summer?'light':'drum',[x,1.85,z],[.195,.48,.195],winter?'#ff9f32':summer?'#daab75':bronze);
  p.add('cone',[x,2.15,z],[.58,.17,.58],bronze);
 }
}
function Glass({x,y,z,w,h,d}:{x:number;y:number;z:number;w:number;h:number;d:number}){
 return <mesh position={[x,y,z]} raycast={()=>null}><boxGeometry args={[w,h,d]}/>
  <meshStandardMaterial transparent depthWrite={false} opacity={.145} color="#abedec" metalness={.26} roughness={.15}/></mesh>;
}
export function Conservatory({world,overview}:{world:Journey;overview:boolean}){
 const season=useContext(SeasonScope),winter=season==='Đông',summer=season==='Hạ';
 const plant=useMemo(()=>(p:Pieces)=>planting(p,season),[season]);
 const details=useMemo(()=>(p:Pieces)=>fittings(p,season,overview),[season,overview]);
 const wings=useRef<Group>(null),doors=useRef<Group>(null),fans=useRef<Group>(null);
 const open=useRef(summer?1:0),slide=useRef(0);
 useFrame(({gl},dt)=>{
  open.current=MathUtils.damp(open.current,summer?1:0,5,Math.min(.1,dt));
  for(const [i,panel] of wings.current!.children.entries()){
   const shift=.86*open.current;
   panel.scale.z=1-shift;
   panel.position.z=(i?1:-1)*b/2*(1+shift);
   panel.position.y=3.01-.36*shift;
  }
  const [x,z]=world.actor.at;
  const near=world.get().floor===5&&Math.abs(x-cx)<1.7&&Math.abs(z-cz-b)<1.7;
  slide.current=MathUtils.damp(slide.current,!winter||near?1:0,8,dt);
  doors.current!.children.forEach((leaf,i)=>leaf.position.x=(i?1:-1)*door*(.5+slide.current));
  if(fans.current)fans.current.rotation.y=(world.estate?world.venueMinute:world.seconds)*1.6;
  const meta=gl.domElement.dataset;
  const value=plants[season]+'|'+Math.round(open.current*100)+'|'+(summer?'heat-low':winter?'heat-on':'off');
  if(meta.glasshouse!==value)meta.glasshouse=value;
 });
 return <group name="RF-tea-conservatory" position={[cx,0,cz]}>
  <SetPieces name="tea-frame" build={frame}/><SetPieces name="tea-season" build={details}/>
  <group ref={wings} name="RF-glass-roof">{[-1,1].map(k=><mesh key={k} rotation={[-k*Math.atan(.72/b),0,0]} raycast={()=>null}>
   <boxGeometry args={[width,.033,Math.hypot(b,.72)]}/><meshStandardMaterial transparent depthWrite={false} opacity={winter?.27:.125} metalness={.24} roughness={.14} color={winter?'#ffe3aa':'#94e3ec'}/>
  </mesh>)}</group>
  <Glass x={0} y={1.35} z={-b} w={width} h={2.7} d={.035}/>
  {[-1,1].map(k=><group key={k}>
   <Glass x={k*(a+door)/2} y={1.35} z={b} w={a-door} h={2.7} d={.035}/>
   <Glass x={k*a} y={1.35} z={0} w={.035} h={2.7} d={depth}/>
   <mesh position={[k*a,2.89,0]} rotation-y={Math.PI/2} scale={[b*2/Math.sqrt(3),.48,1]} raycast={()=>null}>
    <circleGeometry args={[1,3,Math.PI/2]}/><meshStandardMaterial transparent opacity={.2} color="#d1edfc" depthWrite={false} side={2}/>
   </mesh>
  </group>)}
  <group ref={doors}>{[-1,1].map(k=><group key={k}><Glass x={0} y={1.34} z={b-.06} w={door} h={2.68} d={.03}/></group>)}</group>
  {winter&&teaTables.map(([x,z])=><pointLight key={x+'/'+z} position={[x-cx,1.64,z-cz]} intensity={1.43} distance={3.4} color="#ffb467"/>)}
  {summer&&<group ref={fans} position={[0,2.74,0]}>{[0,1,2].map(n=><group key={n} rotation-y={n*2.094}>
    <mesh position-x={.34}><boxGeometry args={[.69,.054,.118]}/><meshStandardMaterial color={jade}/></mesh>
  </group>)}</group>}
  {(winter||summer)&&heaters.map(([x,z])=>
    <mesh key={x+'/'+z} name="RF-heat" position={[x,1.86,z]}><sphereGeometry args={[.25,10,8]}/><meshBasicMaterial color="#ff9738" transparent opacity={winter?.32:.085} depthWrite={false}/></mesh>)}
  {[-1,1].flatMap(k=>[-1,1].map(s=><group key={k+'/'+s} position={[k*(a-.72),.055,s*(b-.74)]}>
   {k===-1&&s===-1?<SeasonModel key={season} id={'greenhouse/'+plants[season]} size={1.56} pose={obj=>{obj.position.y=.78;return 0}}>
    <SetPieces name="planting" build={plant}/>
   </SeasonModel>:<SetPieces name="companion" build={plant}/>}
  </group>))}
  <Label text="AURELIA  ·  AFTERNOON TEA" at={[0,2.95,b+.11]} width={4.32} height={.41}/>
 </group>;
}
