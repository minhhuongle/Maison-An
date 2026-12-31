import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {CanvasTexture,BackSide,DoubleSide,ExtrudeGeometry,Group,LatheGeometry,PlaneGeometry,Shape,SRGBColorSpace,Vector2} from 'three';
import {SetPieces,type Pieces} from './SetPieces';
import {bannerFlight} from './timetable';
import type {Hub} from './transit';
const gold='#d5a755',navy='#133549',white='#fff7e6',glass='#24576a';
const taper=(points:number[][])=>new LatheGeometry(points.map(([r,x])=>new Vector2(r,x)),16).rotateZ(-Math.PI/2);
function swept(points:number[][],height:number,round=.08){
 const outline=new Shape(points.map(([x,z])=>new Vector2(x,-z)));
 return new ExtrudeGeometry(outline,{depth:height,bevelEnabled:true,bevelSize:round,bevelThickness:round,bevelSegments:3,steps:1,curveSegments:12}).rotateX(-Math.PI/2);
}
function coachBody(){
 const s=new Shape();
 s.moveTo(-5,.6);s.lineTo(5,.6);s.quadraticCurveTo(5.56,.6,5.46,1.43);s.lineTo(5.23,2.74);
 s.quadraticCurveTo(5.2,3.34,4.52,3.34);s.lineTo(-4.72,3.34);s.quadraticCurveTo(-5.47,3.34,-5.47,2.57);s.lineTo(-5.47,1);s.closePath();
 return new ExtrudeGeometry(s,{depth:2.28,curveSegments:12,bevelEnabled:true,bevelSegments:3,bevelSize:.14,bevelThickness:.14}).translate(0,0,-1.14);
}
const tooling=()=>({
 shell:taper([[0,-8.1],[.34,-7.8],[.92,-4],[1,-2],[1,4],[.92,5.5],[.68,6.65],[.36,7.22],[0,7.47]]),
 wing:swept([[2,0],[-1.45,0],[-3.43,7.21],[-2.6,7.25]],.13),
 rudder:swept([[-4,.55],[-6.34,.39],[-7.26,3.82],[-6.46,3.82]],.13).rotateX(Math.PI/2),
 hull:swept([[-7,-1.45],[-4,-1.86],[2,-1.88],[5,-1.23],[7.65,0],[5,1.23],[2,1.88],[-4,1.86],[-7,1.45]],.96,.26),
 deck:swept([[-5,-1.47],[1,-1.5],[3.68,-1],[4.45,0],[3.68,1],[1,1.5],[-5,1.47]],.56,.24),
 coach:coachBody()
});
export function useFleetTools(){
 const shapes=useMemo(tooling,[]);
 useEffect(()=>()=>Object.values(shapes).forEach(shape=>shape.dispose()),[shapes]);
 return shapes;
}
function fixtures(p:Pieces,kind:Hub|'tow'){
 const air=kind==='airport'||kind==='tow',tow=kind==='tow';
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>p.add('box',[x,y,z],[w,h,d],c);
 for(const s of [-1,1]){
  if(air){
   for(let j=0;j<(tow?3:18);j++)box(4.4-j*.51,2.03,s*.976,.28,.28,.061,navy);
   box(-6,2,s*1.48,1.54,.11,3,white);
   p.add('box',[-3,2.37,s*7.21],[.87,1.07,.1],gold,[s*.28,0,.16]);
   if(!tow){
    for(const [x,d,r,c] of [[.02,2.24,.62,navy],[1.14,.17,.65,gold],[1.24,.08,.54,'#101928']] as const)
      p.add('drum',[x,1.26,s*3.27],[2*r,d,2*r],c,[0,0,Math.PI/2]);
    for(let i=0;i<8;i++)p.add('box',[1.3,1.26,s*3.27],[.04,.83,.046],'#738a94',[i*Math.PI/8,0,0]);
   }
   for(const x of [4.51,-1.94]){
    box(x,.68,s*.57,.09,1,.09,navy);
    p.add('drum',[x,.31,s*.57],[.59,.21,.59],'#142133',[Math.PI/2,0,0]);
   }
  }else if(kind==='marina'){
   for(let i=0;i<12;i++){
    const x=i-6,z=s*(1.81-Math.max(x-2,0)*.2);
    if(s===1&&x===0)continue; // opening towards the pier
    box(x,1.53,z,.04,.67,.04,white);
    box(x+(s===1&&Math.abs(x)===1?.24*x:0),1.83,z,s===1&&Math.abs(x)===1?.55:1.07,.043,.05,gold);
    box(x,.81,z,.52,.24,.19,navy);
   }
   box(-1.6,2.89,s*.99,4.91,.48,.17,glass);
  }else{
   for(let i=0;i<11;i++)box(-4.9+.84*i,2.37,s*1.28,.79,1.18,.06,navy);
   box(4.18,1.76,s*1.29,1.28,2.4,.08,glass);
   box(-.54,1.49,s*1.29,9.83,.18,.06,gold);
   for(let j=-1;j<=1;j++){
    box(j*1.51,.99,s*1.29,1.43,.64,.05,navy);
    box(j*1.51,1.18,s*1.33,.33,.044,.04,white);
   }
   box(5.26,2.84,s*1.46,.76,.09,.13,navy);box(5.64,2.55,s*1.5,.14,.51,.24,glass);
   for(const x of [-3.61,3.04])for(const [radius,z,c] of [[.72,1.21,navy],[.6,1.36,'#191e25'],[.36,1.5,'#dbe5ec'],[.18,1.54,gold]] as const)
    p.add('drum',[x,.66,s*z],[radius*2,.19,radius*2],c,[Math.PI/2,0,0]);
   p.ball(5.56,.99,s*.94,.28,'#fff5c2',true);p.ball(-5.61,1.12,s*.94,.26,'#f13121',true);
  }
 }
 if(kind==='coach')p.add('box',[5.45,2.34,0],[.16,1.47,2.29],navy,[0,0,.17]);
 if(kind==='marina'){
  box(-2,3.34,0,5.38,.18,2.57,white);box(-2,4,0,.1,1.29,.1,gold);box(-2,4.38,0,1.75,.09,.13,white);
 }
}
export function Craft({kind,tools,moving=false}:{kind:Hub|'tow';tools:ReturnType<typeof tooling>;moving?:boolean}){
 const trim=useMemo(()=>(p:Pieces)=>fixtures(p,kind),[kind]);
 const lamps=useRef<Group>(null),prop=useRef<Group>(null);
 const tow=kind==='tow';
 useFrame(({clock})=>{
  if(lamps.current)lamps.current.visible=clock.elapsedTime%1<.54;
  if(prop.current&&moving&&prop.current.parent?.parent?.userData.flying)prop.current.rotation.x=clock.elapsedTime*22;
 });
 return <group>
  <SetPieces name={kind+'-trim'} build={trim}/>
  {kind==='coach'?<mesh geometry={tools.coach}><meshStandardMaterial color={white}/></mesh>:
   kind==='marina'?<>
    <mesh geometry={tools.hull} position-y={.16}><meshStandardMaterial color="#17596a"/></mesh>
    <mesh geometry={tools.hull} scale={[1.01,.24,1.01]} position-y={1.05}><meshStandardMaterial color={gold}/></mesh>
    {[0,1].map(i=><mesh key={i} geometry={tools.deck} scale={i?[.59,.77,.67]:[1,1,1]} position={[-i,1.56+i*.71,0]}><meshStandardMaterial color={i?white:glass}/></mesh>)}
    {[-1,1].map(k=><mesh key={k} position={[-3,1.82,k*1.98]}><torusGeometry args={[.3,.085,6,14]}/><meshStandardMaterial color="#f16a39"/></mesh>)}
   </>:<>
    <mesh geometry={tools.shell} position-y={1.84}><meshStandardMaterial color={tow?'#f4be43':white} metalness={.21}/></mesh>
    <mesh position={[tow?3:5.95,2.24,0]} scale={[1.13,tow?.95:.4,.84]}><sphereGeometry args={[1,16,8]}/><meshStandardMaterial color={navy} roughness={.16}/></mesh>
    <mesh geometry={tools.rudder} position={[0,1.96,-.061]}><meshStandardMaterial color={navy} side={DoubleSide}/></mesh>
    {[-1,1].map(s=><mesh key={s} geometry={tools.wing} position-y={1.78} scale-z={s}><meshStandardMaterial color={white} side={DoubleSide}/></mesh>)}
    <group ref={lamps}>{[-1,1].map(k=><mesh key={k} position={[-2.9,2.88,k*7.34]}><sphereGeometry args={[.16,8,6]}/><meshBasicMaterial color={k>0?'#ef4849':'#52ff91'}/></mesh>)}</group>
    {tow&&<group ref={prop} position={[7.54,1.83,0]}><mesh><boxGeometry args={[.17,3.71,.22]}/><meshStandardMaterial color={navy}/></mesh><mesh><sphereGeometry args={[.31,12,8]}/><meshStandardMaterial color={gold}/></mesh></group>}
   </>}
 </group>
}

export function TowFlight({time,muted}:{time:{current:number};muted:boolean}){
 const tools=useFleetTools();
 return <>{([0,1] as const).map(lane=><BannerPlane key={lane} {...{time,muted,tools,lane}}/>)}</>;
}
function BannerPlane({time,lane,tools,muted}:{time:{current:number};lane:0|1;tools:ReturnType<typeof useFleetTools>;muted:boolean}){
 const plane=useRef<Group>(null),tow=useRef<Group>(null);
 const panel=useMemo(()=>{
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=200;
  const g=canvas.getContext('2d')!;
  g.fillStyle='#fffbed';g.fillRect(0,0,2048,200);g.strokeStyle=gold;g.lineWidth=14;g.strokeRect(7,7,2034,186);
  g.fillStyle=navy;const title=lane?'AURELIA GRAND SAIGON · ƯU ĐÃI TIỆC CƯỚI':'AURELIA GRAND SAIGON';
  g.font='bold 88px Georgia,serif';
  g.font='bold '+Math.min(148,Math.floor(88*1950/g.measureText(title).width))+'px Georgia,serif';
  g.textAlign='center';g.textBaseline='middle';g.fillText(title,1024,103);
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  const cloth=new PlaneGeometry(28,4.2,32,1).translate(-14,0,0);
  const reverse=cloth.clone();
  for(let i=0;i<reverse.attributes.uv.count;i++)reverse.attributes.uv.setX(i,1-reverse.attributes.uv.getX(i));
  reverse.setAttribute('position',cloth.attributes.position);
  return {map,cloth,reverse};
 },[lane]);
 useEffect(()=>()=>{panel.map.dispose();panel.cloth.dispose();panel.reverse.dispose()},[panel]);
 useFrame(({gl})=>{
  const pose=bannerFlight(time.current,lane),g=plane.current!;
  g.visible=!(muted&&pose.active);
  g.position.set(pose.x,pose.y,pose.z);g.rotation.y=pose.yaw;g.children[0].userData.flying=pose.active;
  const flag=tow.current!;flag.visible=pose.spread>0;flag.scale.x=Math.max(.001,pose.spread);
  const key=lane?'towFollower':'tow';
  if(gl.domElement.dataset[key]!==pose.state)gl.domElement.dataset[key]=pose.state;
  if(!g.visible)return;
  if(!flag.visible)return;
  const v=panel.cloth.attributes.position;
  for(let i=0;i<v.count;i++){
   const x=v.getX(i);v.setZ(i,.52*Math.sin(time.current*6+x*.74)*(-x/28));
  }
  v.needsUpdate=true;
 });
 return <group ref={plane} name={lane?"aurelia-aerial-follower":"maison-an-aerial"}>
  <group scale={.58}><Craft kind="tow" tools={tools} moving/></group>
  <group ref={tow} position={[-4.39,1.06,0]}>
   {[-1,1].map(side=><mesh key={side} position={[-2.5,side*1.05,0]} rotation={[0,0,-side*.398]}><boxGeometry args={[5.46,.068,.068]}/><meshBasicMaterial color={gold}/></mesh>)}
   <group position-x={-5}>
    <mesh geometry={panel.cloth}><meshBasicMaterial map={panel.map} toneMapped={false}/></mesh>
    <mesh geometry={panel.reverse}><meshBasicMaterial map={panel.map} toneMapped={false} side={BackSide}/></mesh>
   </group>
  </group>
 </group>;
}
