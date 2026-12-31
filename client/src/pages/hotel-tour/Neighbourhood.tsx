import {Landmark} from './landmarks/Landmark';
import {harbour} from './landmarks/harbour';
import {busDepot} from './landmarks/busDepot';
import {airport} from './landmarks/airport';
import {railway} from './landmarks/rail';
import {terminals} from './transit';
import {FestivalSky} from './FestivalSky';
import {useEffect,useMemo,useRef,useSyncExternalStore} from 'react';
import {useFrame} from '@react-three/fiber';
import {type Mesh,type CylinderGeometry,type MeshBasicMaterial,AdditiveBlending,CanvasTexture,Color,DoubleSide,Group,InstancedMesh,Object3D,SRGBColorSpace,Vector3} from 'three';
import {useBillboard} from './useBillboard';
import {SITE_SCALE,level,type XYZ} from './building';
import {SetPieces,type Pieces} from './SetPieces';
import {hubs,TRAFFIC_NODES,WORLD_BOUNDS,vehicleAt,clearsHotel,lightAt,ROAD_SPLINES} from './transit';
import {arrivalHistory} from './commerce/arrivalHistory';
import {counter} from './commerce/store';
import type {Journey} from './journey';
import type {Season} from './estate';
import {incidentAt} from './civicPlan';
import {CivicQuarter} from './CivicQuarter';
import {RailStation} from './RailStation';
import {Terminal} from './Terminal';
import {tree} from './greenery';
import {greenBelts} from './urbanFootprints';
import {TowFlight} from './FleetModels';
import {ExteriorBoundary} from './Site';

// The active stop already mounts its detailed terminal. Keep only the
// exterior batches of the other stops in the free tour, without extra NPCs.
export function TourTerminals({selected}:{selected:string}){
 return <>
  {hubs.filter(id=>selected!==id).map(id=>{
   const node=terminals[id];
   return <group key={id} position={[node.x,0,node.z]} rotation-y={node.yaw}>
    <group position-z={-11.89}>
     <Landmark design={id==='airport'?airport:id==='coach'?busDepot:harbour} detail={false} cut={false}/>
    </group>
    {id==='marina'&&<mesh position={[0,.01,-74]} rotation-x={-Math.PI/2}>
     <planeGeometry args={[321,112]}/><meshStandardMaterial color="#39adaf"/>
    </mesh>}
   </group>;
  })}
  {selected!=='rail'&&<group position={[75,0,terminals.coach.z-11.89]}>
   <Landmark design={railway} detail={false} cut={false}/>
  </group>}
 </>;
}

const boards=[[-16.8,26.1,0],[16.8,26.1,0],[-151,-87,1.57],[151,-39,-1.57],[-21,-165,0],[29,9,-1.57],[-29,1,1.57]];
function roads(p:Pieces,season:Season,night:boolean){
 const winter=season==='Đông',lit=night||winter;
 const block=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>p.add('box',[x,y,z],[w,h,d],c);
 const grass=winter?'#e8eff6':season==='Hạ'?'#559354':season==='Thu'?'#bd9955':'#92b765';
 const b=WORLD_BOUNDS;
 const curb=winter?'#eef2f6':'#ccbaa3',asphalt='#454d58';
 block((b.east+b.west)/2,-.54,(b.south+b.north)/2,b.east-b.west,1,b.south-b.north,grass);
 for(const [i,{x,front,back}] of TRAFFIC_NODES.entries()){
  const middle=(front+back)/2,span=front-back;
  if(i){
   for(const side of [-1,1]){
    const link=(TRAFFIC_NODES[0].x+x)/2;
    block(side*link,.018,back,link*2-2*x-3.91,.064,3.98,asphalt);
    for(let j=x+3;j<TRAFFIC_NODES[0].x-2;j+=3)
     block(side*j,.06,back,1.62,.008,.07,'#f6e5ba');
   }
   block(0,.021,(back+TRAFFIC_NODES[0].back)/2,4,.058,back-TRAFFIC_NODES[0].back-3.91,asphalt);
  }

  for(const s of [-1,1]){
   const z=s===1?front:back;
   block(0,-.048,z,x*2+7.6,.14,7.6,curb);
   block(s*x,-.048,middle,7.6,.14,span,curb);
   block(0,.034,z,x*2+4,.035,4,asphalt);
   block(s*x,.035,middle,4,.035,span,asphalt);
   for(let j=-x+3;j<x-2;j+=3)for(const k of [-1,1])
    block(j,.058,z+k*1.84,2,.009,.066,'#fff1c4');
   for(let j=back+4;j<front-3;j+=3)for(const k of [-1,1])
    block(s*x+k*1.84,.058,j,.066,.009,2,'#fff1c4');
   for(let j=0;j<8;j++)for(const u of [0,x-5,5-x])
    block(u,.06,z-1.53+j*.436,1.81,.01,.21,'#f5eddb');
   for(let j=back+6;j<front-3;j+=6){
    if(i&&s>0&&j>-9&&j<19)continue;
    if(!i&&(Math.abs(j-middle)<5||Math.abs(j-TRAFFIC_NODES[1].back)<3))continue;
    const u=s*(x-3.55);
    tree(p,u,j,season,1);
    p.add('drum',[u,1.7,j+2],[.098,3.4,.098],'#344754');
    p.ball(u,3.4,j+2,.38,lit?'#fff1ab':'#fffbe4',lit);
   }
   if(!i)for(let j=-137;j<138;j+=7)if(Math.abs(j)>16&&(s<0||Math.abs(j)<54))tree(p,j,z+4*s,season,1);
  }
 }
 // The neighbouring blocks sit on paved lots, separated by narrow landscaped streets.
 for(const side of [-1,1]){
  for(const [x,z,w,d] of [[45,-10,30,46],[31,-47,52,9],[35,43,52,17]]){
   block(side*x,-.024,z,w,.135,d,winter?'#d1dbe0':'#bdb6a8');
  }
  block(side*49.98,.019,-10,1.28,.068,52,asphalt);


  for(let j=0;j<9;j++){
   tree(p,side*(10+j*6),37,season,.86);
   tree(p,side*(10+j*6),-41.25,season,.89);
  }
  for(let j=0;j<6;j++)tree(p,side*32,-28+j*7,season,.92);
 }
 for(const side of [-1,1]){
  for(const z of greenBelts){
   block(side*72,.012,z,127,.09,8,winter?'#f1f4ed':'#739c59');
   for(let j=0;j<18;j++)tree(p,side*(12+j*7),z+Math.cos(j)*1.5,season,.9+.4*Math.sin(j)**2);
  }
  for(let j=0;j<11;j++)tree(p,side*64,-29+j*5,season,1.18);
 }
 // Separate platform for passengers between the two one-way carriageways.
 for(const sign of [-1,1])for(let i=0;i<4;i++){
  block(sign*(i*4+2),.057,31,3.94,.04,.37,i%2?'#d3ad54':'#fff5d8');
 }
 for(const [x,z,a] of boards){
  block(x,.2,z,.82,.44,.82,'#85887f');
  block(x,.445,z,.58,.07,.58,'#28394b');
  block(x,1.86,z,.34,2.8,.34,'#364859');
  block(x,.62,z,.41,.29,.41,'#1f2c39');
  block(x,.81,z,.36,.07,.36,'#d2a054');
  p.add('box',[x,3.095,z],[2.58,.16,.24],'#172331',[0,a,0]);
  for(const k of [-1,1]){
   p.add('box',[x+k*.52*Math.cos(a),2.61,z-k*.52*Math.sin(a)],[.12,1.34,.16],'#435565',[0,a,-k*.82]);
  }
 }
}
function sign(w:number,h:number){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;map.generateMipmaps=true;
 return {map,g:c.getContext('2d')!};
}
function Billboards({world}:{world:Journey}){
 const screen=useBillboard(world);
 return boards.map(([x,z,a],i)=><group name={'aurelia-led-'+i} key={x+'/'+z} position={[x,5.18,z]}
    rotation={[0,a,0]} scale={[1/SITE_SCALE,1,1/SITE_SCALE]}>
  <mesh><boxGeometry args={[7.06,4.085,.24]}/><meshStandardMaterial color="#172331" metalness={.55} roughness={.42}/></mesh>
  {[-1,1].map(s=><mesh key={s} position={[0,0,s*.125]} rotation={[0,s<0?Math.PI:0,0]} material={screen}>
   <planeGeometry args={[6.8,3.825]}/>
  </mesh>)}
 </group>);
}
const palette=['#ffc345','#22eeff','#ff39b8','#ffffff','#9954ff'].map(c=>new Color(c));
function SkyName({time,cut,muted}:{muted:boolean;time:{current:number};cut:boolean}){
 // A single sprite and three tint uniforms. No texture uploads during the chase.
 const logo=useMemo(()=>{
  const {map,g}=sign(2048,300);
  g.textAlign='center';g.textBaseline='middle';g.font='bold 150px Georgia,serif';
  g.fillStyle=g.shadowColor='#ffffff';
  for(const blur of [38,12,0]){g.shadowBlur=blur;g.fillText('AURELIA GRAND SAIGON',1024,156,1930);}
  return map;
 },[]);
 const colors=useMemo(()=>[new Color(),new Color(),new Color()],[]);
 useEffect(()=>()=>logo.dispose(),[logo]);
 const root=useRef<Group>(null);
 const reduced=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)').matches,[]);
 useFrame(({camera,gl})=>{
  const group=root.current!,minute=time.current%1440;
  const on=minute>=1080||minute<360;
  group.visible=!muted&&on&&Math.hypot(camera.position.x,camera.position.z+7)>36&&camera.position.y<46;
  const phase=reduced?0:minute%20;
  const step=Math.floor(phase),beat=step%4,fade=phase-step;
  const tag=on?String(step):'off';
  if(gl.domElement.dataset.skyCycle!==tag)gl.domElement.dataset.skyCycle=tag;
  if(!group.visible)return;
  for(let i=0;i<3;i++){
   const k=(step+i)%5;
   const pulse=reduced?.95:beat===i||beat===3?.77+.23*Math.sin(Math.PI*fade):.58;
   colors[i].copy(palette[k]).lerp(palette[(k+1)%5],fade*fade*(3-2*fade)).multiplyScalar(pulse);
  }
  for(const o of group.children){
   if(o.userData.cluster===undefined)continue;
   const {cluster,strength}=o.userData;
   const mat=(o as Mesh<CylinderGeometry,MeshBasicMaterial>).material;
   mat.color.copy(colors[cluster]);
   mat.opacity=strength*(beat===3||cluster===beat?1:.58);
  }
 });
 // In section view the front roof edge is open. Keep all four projectors
 // and move the front pair to the remaining slab with their beams attached.
 const frontZ=cut?-5.3:3;
 const lamps=[[-11,-15],[11,-15],[-12,frontZ],[12,frontZ]];
 return <group position={[0,level(5).elevation,0]}>
  {lamps.map(([x,z])=><mesh key={x} position={[x,.7,z]}><cylinderGeometry args={[.26,.18,.45,8]}/><meshStandardMaterial color="#715635"/></mesh>)}
  <group ref={root} name="sky-logo">
   <sprite position={[0,18,-6]} scale={[44,6.45,1]}><spriteMaterial map={logo}
    onBeforeCompile={shader=>{
     shader.uniforms.wordTints={value:colors};
     shader.fragmentShader='uniform vec3 wordTints[3];\n'+shader.fragmentShader.replace(
      'outgoingLight = diffuseColor.rgb;',
      'outgoingLight = diffuseColor.rgb * (vMapUv.x < 0.383 ? wordTints[0] : vMapUv.x < 0.679 ? wordTints[1] : wordTints[2]);'
     );
    }} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false}/></sprite>
   {lamps.flatMap(([x,z])=>{
    const a=new Vector3(x,.93,z),b=new Vector3(x*.29,17,-6),delta=b.clone().sub(a),o=new Object3D();
    o.quaternion.setFromUnitVectors(new Vector3(0,1,0),delta.clone().normalize());
    return [.34,1.42,2.43].map((w,i)=><mesh key={x+'-'+i} position={a.clone().lerp(b,.5)} quaternion={o.quaternion} userData={{cluster:x===-11?0:x===11?2:1,strength:[.26,.072,.025][i]}}>
     <cylinderGeometry args={[w,.105,delta.length(),12,1,true]}/><meshBasicMaterial transparent depthWrite={false} blending={AdditiveBlending} color="#ffdc8b" side={DoubleSide}/></mesh>);
   })}
  </group>
 </group>
}
function Fleet({minute,world}:{world:Journey;minute?:number}){
 const ref=useRef<InstancedMesh>(null),obj=useMemo(()=>new Object3D(),[]),tint=useMemo(()=>new Color(),[]);
 const signals=useRef<Group>(null);
 useFrame(()=>{
  const batch=ref.current!,t=world.city.trafficMinute;
  const trips=arrivalHistory.at(counter.read().book,minute)?.arrivals?.transfers;
  const emergency=incidentAt('police',t,world.estate?.conflict);
  const yielding=emergency.active?Math.min(1,emergency.elapsed*2,Math.max(0,12-emergency.elapsed)):0;
  let n=0;
  for(let i=0;i<40;i++){
   const {x,z:roadZ,yaw,stopped}=vehicleAt(t,i%20,Math.floor(i/20));
   // Reserve the south half of the front road for both response vehicles.
   const z=i<20&&roadZ===TRAFFIC_NODES[0].front?roadZ-yielding*Math.min(1,Math.max(0,105-Math.abs(x))):roadZ;
   if(!clearsHotel(x,z))continue;
   const part=(d:number,y:number,side:number,size:XYZ,c:string)=>{
    obj.position.set(x+Math.sin(yaw)*d+Math.cos(yaw)*side,y,z+Math.cos(yaw)*d-Math.sin(yaw)*side);
    obj.rotation.y=yaw;obj.scale.set(...size);obj.updateMatrix();
    batch.setMatrixAt(n,obj.matrix);batch.setColorAt(n++,tint.set(c));
   };
   const color=i<20?['#ebc06c','#166256','#e6ecef'][i%3]:['#782b35','#faf4e7','#203349','#707c91'][i%4];
   part(0,.51,0,[1.36,.63,2.93],color);
   part(-.16,.99,0,[1.18,.54,i<20?2.19:1.68],'#274455');
   part(-.16,1.29,0,[1.23,.088,i<20?2.24:1.72],color);
   if(i<20){
    part(0,1.42,0,[.54,.16,.23],'#ffcb50');
    // Silhouettes sit just inside the side window reveals. One traveller
    // per assigned seat, drawn in the same batch as the moving vehicle.
    const load=world.city.taxiLoads[i];
    for(let seat=0;seat<load;seat++){
     const side=seat%2?-.598:.598,d=-.78+Math.floor(seat/2)*.73;
     part(d,.92,side,[.31,.20,.036],'#cc8c4c');
     part(d,1.09,side,[.196,.18,.035],'#f3cba7');
     part(d,1.19,side,[.22,.067,.037],'#462e24');
    }
    const ride=trips?.find(v=>v.car===i&&t>=v.board&&t<v.end);
    if(ride){
     part(-.75,1.49,0,[.97,.35,.53],ride.returning?'#a9684d':'#b88c31');
     for(const side of [-1,1])part(-.75,1.5,side*.32,[.077,.37,.545],'#fff5cb');
    }
   }
   for(const side of [-1,1]){
    for(const d of [-1,1])part(d,.3,side*.67,[.12,.42,.43],'#192331');
    part(1.48,.57,side*.42,[.29,.16,.055],'#fff5b6');
    part(-1.48,.55,side*.42,[.26,.17,.049],stopped?'#ff190a':'#8e2118');
   }
  }
  batch.count=n;batch.instanceMatrix.needsUpdate=true;batch.instanceColor!.needsUpdate=true;
  signals.current!.children.forEach((light,i)=>{
   const phase=lightAt(t,ROAD_SPLINES[i]);
   light.children[1].visible=phase==='red';
   light.children[2].visible=phase==='amber';
   light.children[3].visible=phase==='green';
  });
 });
 return <><instancedMesh name="city-fleet" ref={ref} args={[undefined,undefined,640]} frustumCulled={false}>
  <boxGeometry/><meshStandardMaterial/>
 </instancedMesh><group ref={signals}>{ROAD_SPLINES.map(sign=>{
  const dx=Math.sin(sign.angle),dz=Math.cos(sign.angle);
  const approach=sign.centerS-sign.stopLineS;
  const x=sign.x-dx*approach,z=sign.z-dz*approach;
  return <group key={sign.intersectionId} position={[x,0,z]} rotation={[0,sign.angle,0]}>
   <group position={[2.55,0,0]}>
    <mesh position={[0,1.45,0]}><boxGeometry args={[.18,2.9,.18]}/><meshStandardMaterial color="#1a2631"/></mesh>
    <mesh position={[0,2.95,0]}><boxGeometry args={[.55,1.32,.36]}/><meshStandardMaterial color="#1a2631"/></mesh>
   </group>
   {['#ff2912','#ffb822','#17ff92'].map((color,i)=><mesh key={i} position={[2.55,3.35-i*.4,-.22]}><sphereGeometry args={[.19,8,6]}/><meshBasicMaterial color={color}/></mesh>)}
   <mesh position={[0,.074,0]}><boxGeometry args={[3.7,.012,.18]}/><meshBasicMaterial color="#fff9e4"/></mesh>
  </group>
 })}</group></>;
}
export function Neighbourhood({world,vehicles,night,previewHour}:{world:Journey;vehicles:boolean;night:boolean;previewHour:number}){
 useSyncExternalStore(world.festival.subscribe,world.festival.snapshot);
 const blessing=!!world.festival.active;
 const time=useRef(0),clock=useRef(0),season=world.season;
 const build=useMemo(()=>(p:Pieces)=>roads(p,season,night),[season,night]);
 useFrame((_,dt)=>{
  const book=counter.read().book;
  if(!world.paused)clock.current+=Math.min(dt,.12);
  const base=book?Math.floor(book.now/1440)*1440:0;
  time.current=world.readPreview()!==undefined?base+world.readPreview()!:world.estate||world.timelineMinute!==undefined?base+world.venueMinute:
   previewHour*60+(previewHour===8?14:0)+(clock.current/2)%20;

 },-2);
 return <>
  <SetPieces name="city-streets" build={build}/>
  <ExteriorBoundary name="LED"><Billboards world={world}/><SkyName time={time} muted={blessing} cut={world.get().camera==='panorama'&&world.get().section==='cut'}/></ExteriorBoundary>
  <ExteriorBoundary name="CivicQuarter"><CivicQuarter {...{time,world,vehicles}}/></ExteriorBoundary>
  {vehicles&&<Fleet world={world} minute={world.timelineMinute}/>}
  <ExteriorBoundary name="banner"><TowFlight time={time} muted={blessing}/></ExteriorBoundary>
  <ExteriorBoundary name="festival"><FestivalSky {...{time,clock,night,world}}/></ExteriorBoundary>
  {world.get().camera==='rail'&&<ExteriorBoundary name="rail"><RailStation time={time} cut={world.get().section==='cut'}/></ExteriorBoundary>}
  {hubs.filter(hub=>world.get().camera===hub).map(hub=><ExteriorBoundary key={hub} name={hub}><Terminal city={world.city} section={world.get().section} minute={world.timelineMinute} {...{hub,season,night,time,clock}}/></ExteriorBoundary>)}
 </>;
}
