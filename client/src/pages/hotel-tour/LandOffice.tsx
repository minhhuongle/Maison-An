import {useMemo,useRef,useSyncExternalStore} from 'react';
import {useFrame} from '@react-three/fiber';
import {SRGBColorSpace,PerspectiveCamera,Vector3,type Group} from 'three';
import {SITE_SCALE} from './building';
import {TRAFFIC_NODES} from './transit';
import {Chibi} from './Shapes';
import {SetPieces,type Pieces} from './SetPieces';
import type {Journey} from './journey';
import {patrol} from './management/simulation/expansion';
import {approach,boundary,outerPath,signs,site,type Parcel,type Status} from './management/simulation/cadastre';

const ink='#19344a',gold='#dda756',teal='#117872',ivory='#fff1ce',stone='#dad5be';
const boxFor=(p:Pieces)=>(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>
 p.add('box',[x,y,z],[w,h,d],c);

function precinct(p:Pieces){
 const box=boxFor(p),width=2*site.halfWidth;
 box(0,-.53,1.5,width,1.12,27,stone);
 // The southern footway links the headquarters to both outer ring sidewalks.
 const ring=TRAFFIC_NODES[0],span=site.z+site.road-ring.front-4.5;
 box(-site.x,.05,site.road,ring.x*2+5,.04,5,'#526273');
 for(const side of [-1,1]){
  const x=side*ring.x-site.x;
  box(x,.05,site.road-2.5-span/2,5,.04,span,'#526273');
  box(side*(outerPath+.77)-site.x,.06,site.walk-(span+1)/2,1.55,.06,span+1,'#eddfcb');
  for(let offset=4;offset<span;offset+=3)box(x,.08,site.road-offset,.09,.02,1.55,ivory);
 }
 box(-site.x,.06,site.walk,outerPath*2,.06,2,'#eddfcb');
 for(let k=-138;k<=138;k+=3){
  box(k-site.x,.08,site.road,1.55,.02,.09,ivory);
  box(k-site.x,.09,9.48,2.91,.12,.18,ivory);
 }
 for(let i=0;i<7;i++)box(site.hallX,.081,10.1+i*.62,3.4,.015,.34,ivory);
 for(const [z,depth] of [[site.trees,3],[16,2.8]]){
  box(0,-.47,z,width,1.06,depth,'#8ba573');
  for(let x=-10;x<=10;x+=4){
   if(z>0&&Math.abs(x-site.hallX)<3)continue;
   p.ball(x,.42,z,1.28,'#669868');
   if(z<0||x%12===0){
    p.add('drum',[x,1.24,z],[.26,2.34,.26],'#86604e');
    p.ball(x,2.67,z,2.38,x%8?'#38856d':'#669868');
    p.ball(x+.33,3.46,z,1.42,'#55855d');
   }
  }
 }
}

const storey=3.65;
function floor(level:number){
 return (p:Pieces)=>{
  const box=boxFor(p);
  // Continuous landing around a real opening in the upper floor slabs.
  box(1.6,.32,0,9,.28,9.8,ivory);
  for(const side of [-1,1])box(-4.5,.32,side*3.7,3.2,.28,2.4,ivory);
  if(!level)box(-4.5,.32,0,3.2,.28,5,ivory);
  box(0,2.07,-4.66,12,3.65,.34,stone);
  if(level===2)box(0,3.79,0,12,.1,9.7,ivory);
  for(const x of [-1.8,1.8])box(x,3.68,.28,2.06,.1,.52,'#ffe5a5');
  box(0,.33,4.93,12.1,.22,.12,ink);
  box(0,.49,4.93,12.1,.07,.13,gold);
  for(const side of [-1,1]){
   box(side*5.86,2,0,.32,3.64,9.25,ivory);
   for(let i=-3;i<=3;i+=2){
    box(side*6.05,2.06,i,.1,2.35,1.65,teal);
    box(side*6.12,2.06,i,.06,1.99,1.43,'#7ba5b3');
   }
   box(side*5.75,2.1,4.68,.52,3.63,.55,teal);
   box(side*5.75,2.1,4.98,.12,3.3,.07,gold);
  }
  if(level<2){
   for(let i=0;i<15;i++)box(-4.6,.46+storey*(i+.5)/15,2.33-i/3,1.85,storey/15,.334,stone);
   p.add('box',[-3.57,3.1,0],[.10,.1,6.15],teal,[Math.atan(storey/5),0,0]);
   for(let i=0;i<5;i++)box(-3.57,1.05+i*.73,2-i,.08,1,.08,teal);
  }
  // T1 reception, T2 survey drawing tables, T3 title archives and meeting room.
  if(level===0){
   for(let j=0;j<3;j++)box(0,.14+j*.14,6.49-j*.53,6,.14,.54,ivory);
   box(0,.31,5.13,6,.3,.5,ivory);
   for(const side of [-1,1]){
    for(const x of [2.45,5.2]){
     box(side*x,1.94,5.41,.38,3.52,.38,teal);
     box(side*x,1.94,5.62,.09,3.52,.06,gold);
     for(const y of [.35,3.21])box(side*x,y,5.41,.64,.28,.64,ivory);
    }
    box(side*4,.84,1,2.8,.78,1.27,teal);
    box(side*4,1.42,.52,2.8,1.35,.27,teal);
    box(side*5,.56,6.6,1,1,1,ink);
    p.ball(side*5,1.35,6.6,1.4,'#48936d');
   }
   box(0,1,1.46,4.65,1.05,1,teal);
   box(0,1.58,1.46,4.86,.13,1.12,ivory);
   box(0,1.29,1.98,4.61,.07,.04,gold);
   for(const x of [-1.5,1.5]){
    box(x,1.95,1.22,.9,.59,.16,ink);
    box(x,1.95,1.31,.8,.48,.04,'#83d7d8');
   }
   box(0,2.45,-4.4,6,2, .15,teal);
   for(let i=-1;i<=1;i++)box(i*1.23,2.45,-4.3,.92,1.43,.1,ivory);
  }else{
   box(0,.55,4.92,11.1,.17,.18,teal);
   for(const x of [-1,1.5,4]){
    box(x,1.9,-3.98,2.2,2.88,.96,teal);
    for(let j=0;j<4;j++)box(x,.92+.64*j,-3.43,2,.5,.15,j%2?ivory:stone);
   }
   for(const x of level===1?[-.6,3.36]:[1.35]){
    const width=level===1?2.72:5.7;
    box(x,1.31,.5,width,.16,2.1,gold);
    box(x,1.42,.5,width*.78,.04,1.55,ivory);
    for(const s of [-1,1]){
     box(x+width*.39*s,.9,.5,.14,.85,1.9,ink);
     if(s===1){
      const seat=x+(level===2?1.95:.47);
      box(seat,.81,2.15,.13,.68,.13,ink);
      box(seat,1.03,2.15,.88,.17,.8,teal);
      box(seat,1.39,2.5,.88,.76,.12,teal);
     }
    }
   }
  }
 };
}
// Separate static batches let the cutaway hide only the facade, without
// changing any shared material, the site clipping planes or the camera.
function glazing(p:Pieces){
 const box=boxFor(p);
   for(let i=-2;i<=2;i++){
    const x=i*2.17;
    box(x,1,4.6,2.17,1.12,.32,ivory);
    box(x,2.52,4.64,2.05,1.94,.13,i%2?'#92bec6':'#70a3b8');
    box(x,2.52,4.74,.07,1.95,.07,ink);
    box(x,3.23,4.74,2,.07,.07,teal);
    box(x+.99,2.5,4.83,.13,2.27,.47,gold);
    box(x,1.5,4.87,2.13,.1,.41,teal);
   }
}
function fascia(p:Pieces){
 const box=boxFor(p);
   box(0,3.84,5.43,11.95,1.38,1.32,ink);
   for(const y of [3.16,4.52])box(0,y,5.44,12.1,.077,1.4,gold);
}
function workstations(p:Pieces){
 const box=boxFor(p);
 for(const x of [-.6,3.36]){
  box(x+.76,1.79,.65,.08,.76,.08,ink);
  box(x+.76,2.05,.65,1.08,.74,.12,ink);
  box(x+.76,2.05,.72,.98,.63,.04,'#70ced5');
  for(let i=0;i<3;i++)box(x+.65,1.91+i*.14,.75,.57,.047,.02,ivory);
  box(x+.54,1.48,1.25,.73,.06,.24,ink);
 }
}
function archives(p:Pieces){
 const box=boxFor(p);
 for(let i=0;i<12;i++){
  const x=-1.94+i*.58;
  for(let j=0;j<3;j++){
   box(x,1.04+j*.64,-3.26,.49,.53,.24,[ink,teal,'#b87241'][(i+j)%3]);
   box(x,1.17+j*.64,-3.12,.26,.09,.05,ivory);
  }
 }
 for(let i=0;i<4;i++)box(-.65,1.5+i*.092,.6,.85,.085,1.22,i%2?teal:ivory);
}
function roof(p:Pieces){
 const box=boxFor(p);
 box(0,.34,0,12.65,.4,10.12,ink);
 box(0,.59,0,12.36,.12,9.97,gold);
 box(0,.74,0,12.16,.19,9.73,ivory);
 box(-2.45,1.82,-1.52,5.54,2.02,4.76,stone);
 box(-2.45,2.86,-1.52,5.85,.25,5.1,teal);
 for(let i=0;i<6;i++)box(-2.45,1.51+i*.17,.89,3.54,.09,.14,ink);
 for(const z of [-2,1]){
  box(3.29,1.3,z,3.1,.94,2.4,'#a0b1af');
  for(let i=0;i<6;i++)box(2.05+i*.48,1.82,z,.28,.12,1.9,ink);
 }
}
const floors=[floor(0),floor(1),floor(2)];

// A single front face follows the camera. The canvas texture is owned and
// disposed by R3F when either the title or status changes.
const swatches:Record<Status,string>={vacant:'#C2D4DF',sale:'#FFC269',review:'#83CFFF',owned:'#62E7BF',hold:'#FFAB91'};
function Sign({plot,status,map=false}:{plot?:Parcel;status?:Status;map?:boolean}){

 const canvas=useMemo(()=>{
  const image=document.createElement('canvas');
  image.width=1152;image.height=plot?432:128;
  const ctx=image.getContext('2d')!;
  const color=status?swatches[status]:'#ffdc8d';
  ctx.fillStyle='#0F2032';ctx.fillRect(0,0,image.width,image.height);
  ctx.strokeStyle=color;ctx.lineWidth=10;
  ctx.strokeRect(6,6,image.width-12,image.height-12);
  ctx.textAlign='center';ctx.textBaseline='middle';
  if(plot&&status){
   ctx.fillStyle=color;ctx.fillRect(5,5,1142,149);
   ctx.fillStyle='#0F2032';ctx.font='bold 114px Arial';
   ctx.fillText('LÔ '+plot.id+'   ·   '+plot.w*plot.d+' m²',576,90,1060);
   const rows=signs[status].split(' / ');
   ctx.fillStyle='#FFFFFF';ctx.font='bold 121px Arial';
   rows.forEach((row,i)=>ctx.fillText(row+(i===0&&rows.length>1?' /':''),576,rows.length===1?302:235+i*121,1070));
  }else{
   ctx.fillStyle=color;ctx.font='bold 96px Arial';
   ctx.fillText('THẨM ĐỊNH ĐẤT ĐAI',576,74,1090);
  }
  return image;
 },[plot,status]);
 const texture=<canvasTexture key={plot?plot.id+status+plot.w+'-'+plot.d:'facade'}
  attach="map" args={[canvas]} colorSpace={SRGBColorSpace} anisotropy={4}/>;
 if(plot){
  // Site scales the horizontal axes before drawing. A bottom-anchored
  // sprite faces the final render camera and stays above the rear rail.
  const width=Math.min(plot.w+.35,10.4);
  return <sprite renderOrder={map?50:0} center={[.5,0]} scale={[width,width*.445,1]}>
   <spriteMaterial toneMapped={false} transparent={map} depthWrite={!map} depthTest={!map}>{texture}</spriteMaterial>
  </sprite>;
 }
 return <mesh>
  <planeGeometry args={[11.4,1.26]}/>
  <meshBasicMaterial toneMapped={false}>{texture}</meshBasicMaterial>
 </mesh>;
}

function Plot({plot,status}:{plot:Parcel;status:Status}){
 const {x,z,w,d,id}=plot,owned=status==='owned';
 const build=useMemo(()=>(p:Pieces)=>{
  const box=boxFor(p),color=swatches[status];
  box(0,.07,0,w,.06,d,owned?'#4c9c88':'#8bb26d');
  for(const side of [-1,1]){
   box(side*(w/2-.2),.11,0,.39,.02,d,ink);
   box(side*(w+site.gate)/4,.11,d/2-.2,(w-site.gate)/2,.02,.39,ink);
  }
  box(0,.11,-d/2+.2,w-.78,.02,.39,ink);
  const points=boundary(plot);
  const path=approach(plot),gate=path[path.length-1];
  const reach=gate.z-z-d/2;
  box(0,.066,d/2+reach/2,site.gate,.046,reach,ivory);
  if(z<0){
   const link=Math.sign(x)*outerPath-x;
   box(link/2,.052,gate.z-z,Math.abs(link)+site.gate,.04,1.45,ivory);
  }
  function post(x:number,z:number,jamb:boolean){
   const h=jamb?1.38:1.02;
   box(x,h/2+.08,z,.16,h,.16,ink);
   box(x,h+.14,z,.22,.13,.22,color);
  }
  post(points[0][0],points[0][1],true);
  for(let i=1;i<points.length;i++){
   const [a,b]=points[i-1],[c,e]=points[i],dx=c-a,dz=e-b;
   const spans=Math.ceil(Math.hypot(dx,dz)/2.2);
   for(let j=1;j<=spans;j++)post(a+dx*j/spans,b+dz*j/spans,i===points.length-1&&j===spans);
   for(const y of [.36,.91])box((a+c)/2,y,(b+e)/2,Math.abs(dx)||.095,.09,Math.abs(dz)||.095,y>.5?ink:ivory);
  }
  box(0,1.79,-d/2-.36,.21,3.52,.21,ink);
  if(owned){
   box(0,.2,.6,w-1.6,.19,d-4,stone);
   for(const k of [-1,1]){
    for(const j of [-1,1])box(k*(w/2-1.1),1.5,j*2.2+.6,.25,2.5,.25,teal);
    box(k*(w/2-1.1),2.74,.6,.26,.27,4.7,gold);
    box(0,2.74,k*2.2+.6,w-2,.27,.26,ink);
   }
   for(let i=0;i<6;i++)box(0,2.92,-1.6+i*.88,w-1.6,.1,.28,ivory);
  }
 },[plot,w,d,x,z,owned,status]);
 return <group name={'parcel/'+id+'/'+signs[status]} position={[x,0,z]}>
  <SetPieces name="boundary" build={build}/>

 </group>;
}

// Mirror Site's non-uniform world transform without changing its camera.
// Test the projected rectangles nearest-first, not just plot distances in plan.
function PlotSigns({world,map}:{world:Journey;map:boolean}){
 const group=useRef<Group>(null),plots=world.expansion.plots;
 const lens=useMemo(()=>new PerspectiveCamera(),[]);
 const direction=useMemo(()=>new Vector3(),[]);
 const rows=useMemo(()=>plots.map((plot,i)=>({
  i,plot,point:new Vector3(),distance:0,width:0,x:0,y:0,shown:false
 })),[plots]);
 useFrame(({camera,size})=>{
  if(!group.current||!size.height)return;
  lens.projectionMatrix.copy(camera.projectionMatrix);
  lens.position.set(camera.position.x*SITE_SCALE,camera.position.y,camera.position.z*SITE_SCALE);
  camera.getWorldDirection(direction);
  direction.x*=SITE_SCALE;direction.z*=SITE_SCALE;
  lens.lookAt(direction.add(lens.position));
  lens.updateMatrixWorld();
  const pixels=size.height*lens.projectionMatrix.elements[5]/2;
  for(const r of rows){
   r.shown=false;
   r.point.set(r.plot.x*SITE_SCALE,3.49,(r.plot.z-r.plot.d/2-.36)*SITE_SCALE).applyMatrix4(lens.matrixWorldInverse);
   r.distance=-r.point.z;
  }
  rows.sort((a,b)=>a.distance-b.distance);
  for(const r of rows){
   const anchor=group.current.children[r.i];
   if(!anchor)continue;
   anchor.visible=false;
   if(r.distance<=0||(!map&&r.distance>95))continue;
   const ndc=r.point.applyMatrix4(lens.projectionMatrix);
   if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1)continue;
   const width=Math.min(r.plot.w+.35,10.4)*SITE_SCALE*pixels/r.distance;
   const factor=map?Math.max(1,Math.min(120,size.width*.21)/width):1;
   r.width=width*factor;
   r.x=ndc.x*size.width/2;r.y=ndc.y*size.height/2+r.width*.165;
   if(rows.some(a=>a.shown&&Math.abs(a.x-r.x)<(r.width+a.width)/2+5&&Math.abs(a.y-r.y)<(r.width+a.width)*.165+4))continue;
   anchor.scale.setScalar(factor);
   anchor.visible=r.shown=true;
  }
 });
 return <group name="parcel-labels" ref={group}>
  {plots.map(plot=><group key={plot.id} position={[plot.x,3.49,plot.z-plot.d/2-.36]}>
   <Sign plot={plot} map={map} status={world.expansion.status(plot.id)}/>
  </group>)}
 </group>;
}

export type LandView='office'|'map';
export function LandOffice({world,view}:{world:Journey;view?:LandView}){
 const office=world.expansion;
 useSyncExternalStore(office.subscribe,office.readRevision);
 const cut=view==='office';
 const agent=useRef<Group>(null),tool=useRef<Group>(null);
 const workers=useRef<(Group|null)[]>([]);
 const step=useRef(patrol(world.venueMinute,office));
 useFrame(()=>{
  let i=0;
  for(const a of world.city.staff)if(a.place==='land'){
   const node=workers.current[i++];
   if(node){node.position.x=a.x-site.x;node.position.z=a.z-site.z;node.rotation.y=a.yaw;node.userData.walking=a.walking;}
  }
  const s=step.current=patrol(office.active?world.venueMinute:0,office);
  agent.current!.position.set(s.x,.105,s.z);
  agent.current!.rotation.y=s.angle;
  tool.current!.visible=s.measuring;
 });
 return <group name="land-office">
  <group position={[site.x,0,site.z]}>
  <SetPieces name="precinct" build={precinct}/>
  <group name="valuation-office">
   <group name="office/sign" position={[0,cut?8.27:0,cut?-1:0]}>
    <SetPieces name="inscription" build={fascia}/>
    <group position={[0,3.84,6.11]}><Sign/></group>
   </group>
   {floors.map((build,i)=><group key={i} name={'office/T'+(i+1)} position={[0,i*storey,0]}>
    <SetPieces name={['reception','survey-studio','valuation-archives'][i]} build={build}/>
    {i>0&&<group name="office/glazing" visible={!cut}><SetPieces name="windows" build={glazing}/></group>}
    {i===1&&<SetPieces name="workstations" build={workstations}/>}
    {i===2&&<SetPieces name="archive-files" build={archives}/>}
    <group ref={el=>{workers.current[i]=el}} name={['receptionist','surveyor-office','appraiser'][i]} scale={1.18} position={[i===2?1.35:i===1?-1:0,.46,i?-1.04:.26]}>
     <Chibi role={i===2?'manager':i?'technician':'desk'}
       animation={()=>({state:workers.current[i]?.userData.walking?'WALK':office.current.reviewing||(i===1&&office.current.surveys.length>0)?'TAKE_NOTES':i===0?'IDLE':'TALK'})}/>
    </group>
   </group>)}
   <group name="office/roof" visible={!cut} position={[0,3*storey,0]}><SetPieces name="plant-room" build={roof}/></group>
  </group>
  </group>
  <PlotSigns world={world} map={view==='map'}/>
  {office.plots.map(plot=><Plot key={plot.id} plot={plot} status={office.status(plot.id)}/>)}
  <group name="surveyor" ref={agent}>
   <Chibi role="technician" animation={()=>({state:step.current.walking?'WALK':step.current.measuring?'TAKE_NOTES':'IDLE'})}/>
   <group ref={tool} position={[.62,0,0]}>
    {[0,2.094,4.189].map(angle=><group key={angle} rotation={[0,angle,0]}>
     <mesh position={[0,.53,.19]} rotation={[.34,0,0]}><cylinderGeometry args={[.03,.044,1.15,6]}/><meshStandardMaterial color={gold}/></mesh>
    </group>)}
    <mesh position={[0,1.17,0]}><boxGeometry args={[.36,.28,.4]}/><meshStandardMaterial color="#ef7034"/></mesh>
   </group>
  </group>
 </group>;
}
