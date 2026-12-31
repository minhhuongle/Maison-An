import {useLayoutEffect,useMemo,useRef,useSyncExternalStore} from 'react';
import {useFrame} from '@react-three/fiber';
import {BufferAttribute,BufferGeometry,CanvasTexture,Color,Group,Mesh,PerspectiveCamera,Points,Quaternion,SRGBColorSpace,Vector3} from 'three';
import {SITE_SCALE} from './building';
import {sparkColors,wish,showSeconds,springDance,moonUp} from './festival';
import type {Journey} from './journey';
import {useLandingLanguage} from '../../i18n/LandingLanguageContext';
import {Sleigh} from './Sleigh';
import {LionDance} from './LionDance';

function texture(w:number,h:number){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
 return {map,g:canvas.getContext('2d',{willReadFrequently:true})!};
}
function Moon(){
 const map=useMemo(()=>{
  const {map,g}=texture(512,512);
  const halo=g.createRadialGradient(256,256,80,256,256,254);
  halo.addColorStop(0,'#FDE68Aaf');halo.addColorStop(.24,'#FDE68A32');halo.addColorStop(1,'#FDE68A00');
  g.fillStyle=halo;g.fillRect(0,0,512,512);
  g.beginPath();g.arc(256,256,88,0,Math.PI*2);
  g.fillStyle='#FEF3C7';g.fill();
  return map;
 },[]);
 useLayoutEffect(()=>()=>map.dispose(),[map]);
 return <mesh name="winter-moon" renderOrder={1}>
  <planeGeometry/><meshBasicMaterial transparent depthWrite={false} fog={false} toneMapped={false} map={map}/>
 </mesh>
}
function droneSign(pair:string,anniversary:boolean,en:boolean,engaged:boolean){
 const message=engaged?(en?'Congratulations on your engagement':'Chúc mừng lễ đính hôn'):en?(anniversary?'Happy anniversary':'A lifetime of happiness'):anniversary?'Mừng ngày kỷ niệm':'trăm năm hạnh phúc';
 const {map,g}=texture(2048,384);
 g.textAlign='center';g.textBaseline='middle';
 const title=engaged||en?pair:wish(pair).replace(' trăm năm hạnh phúc','');
 g.font='bold 164px Arial';g.fillStyle='#ffe59d';g.fillText(title,1024,102,1950);
 g.font='bold 140px Arial';g.fillStyle='#fff9ee';g.fillText(message,1024,281,1960);
 const pixels=g.getImageData(0,0,2048,384).data;
 const points:number[]=[],colors:number[]=[];
 for(let y=4;y<384;y+=8)for(let x=4;x<2048;x+=8){
  if(pixels[(y*2048+x)*4+3]<155)continue;
  points.push(x/2048-.5,(192-y)/2048,.002);
  colors.push(1,y<192?.77:.95,y<192?.19:.78);
 }
 g.globalCompositeOperation='destination-over';
 g.shadowColor='#112342';g.shadowBlur=17;g.lineWidth=14;g.strokeStyle='#152842';
 g.strokeText(message,1024,281,1960);
 g.font='bold 164px Arial';g.strokeText(title,1024,102,1950);
 const dots=new BufferGeometry();
 dots.setAttribute('position',new BufferAttribute(new Float32Array(points),3));
 dots.setAttribute('color',new BufferAttribute(new Float32Array(colors),3));
 return {map,dots};
}
// Target ≥30 FPS on desktop. At most 4 extra draws (swarm, type, near LEDs, fireworks).
// Three equal-size point formations. Match by index to morph without allocating on a frame.
const swarmSize=384;
function shape(index:number,form:number){
 const a=index*2*Math.PI/(swarmSize/2),side=index<swarmSize/2?-1:1;
 if(form===0)return [side*.067+.087*Math.cos(a),.094*Math.sin(a),0];
 if(form===1)return [.169*Math.sin(a)**3,.0096*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)),0];
 const u=(index%(swarmSize/2))/(swarmSize/2);
 if(u<.32)return [side*.05+.035*Math.cos(a/.32),.076+.035*Math.sin(a/.32),0];
 const v=(u-.32)/.68;
 return [side*(.057+.052*Math.cos(2*Math.PI*v)),.025-.154*Math.sin(Math.PI*v),0];
}
function Blessing({world,pair,anniversary,engaged}:{world:Journey;pair:string;anniversary:boolean;engaged:boolean}){
 const en=useLandingLanguage().language==='en';
 const sign=useMemo(()=>droneSign(pair,anniversary,en,engaged),[pair,anniversary,en,engaged]);
 const swarm=useMemo(()=>{
  const geo=new BufferGeometry(),points=new BufferAttribute(new Float32Array(swarmSize*3),3);
  geo.setAttribute('position',points);
  const forms=[0,1,2].map(f=>Array.from({length:swarmSize},(_,i)=>shape(i,f)));
  return {geo,points,forms};
 },[]);
 useLayoutEffect(()=>()=>swarm.geo.dispose(),[swarm]);
 const formation=useRef<Points>(null);
 const near=useRef<Points>(null),letters=useRef<Mesh>(null);
 const particles=useMemo(()=>{
  const n=6*84*3,geo=new BufferGeometry(),color=new Color(),white=new Color('#fff4d7');
  const xyz=new BufferAttribute(new Float32Array(n*3),3),rgb=new BufferAttribute(new Float32Array(n*3),3);
  geo.setAttribute('position',xyz);geo.setAttribute('color',rgb);
  return {geo,color,xyz,rgb,white};
 },[]);
 useLayoutEffect(()=>()=>{sign.map.dispose();sign.dots.dispose()},[sign]);
 useLayoutEffect(()=>()=>particles.geo.dispose(),[particles]);
 useFrame(({camera,size,gl})=>{
  if(!world.festival.active||!moonUp(world.city.minute))return;
  const t=world.festival.elapsed,beat=t/3.25,stage=Math.floor(beat)%3;
  const blend=Math.min(1,Math.max(0,(beat%1-.55)/.45)),u=blend*blend*(3-2*blend);
  const cloud=formation.current!;
  cloud.visible=engaged;
  if(engaged){
    cloud.name=['drone-rings','drone-heart','drone-couple'][stage];
    for(let i=0;i<swarmSize;i++){
      const a=swarm.forms[stage][i],b=swarm.forms[(stage+1)%3][i];
      swarm.points.setXYZ(i,a[0]+u*(b[0]-a[0]),a[1]+u*(b[1]-a[1]),0);
    }
    swarm.points.needsUpdate=true;
  }
  const dots=near.current!,led=letters.current!;
  const close=size.width>900&&camera.position.length()<59;
  dots.visible=close;led.visible=true;
  dots.geometry.setDrawRange(0,Math.floor(Math.min(1,t/.75)*sign.dots.attributes.position.count));
  const {geo,color,xyz,rgb,white}=particles;
  let count=0;
  for(let slot=0;slot<6;slot++){
   // One scheduled launch each 0.63 s, with no queued callbacks on seek.
   const wave=Math.floor((t-slot*.63)/3.78);
   if(wave<0)continue;
   const id=slot+wave*6,age=t-id*.63;
   if(age>2.36||t-age>showSeconds-2.36)continue;
   const x=(slot%2?1:-1)*((engaged?.67:.52)+.055*Math.sin(id*12.93));
   const y=engaged?-.042-.023*(slot%3):-.06-.047*(slot%3);
   for(let i=0;i<84;i++){
    const a=i*2.39996+id,r=Math.sqrt(1-((i+.5)/42-1)**2);
    const flight=Math.max(0,age-.41);
    if(age<.41&&i>6)break;
    const scale=(engaged?.135:.209)*(1-Math.exp(-flight*2.65));
    const ring=anniversary&&id%2===0;
    // Willow, chrysanthemum, halo and palm share one 1,512-point buffer.
    const style=id%4;
    let px=ring?Math.sin(a)**3:r*Math.cos(a);
    let py=ring?(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16:r*Math.sin(a);
    if(!ring){
     if(style===0){px=Math.cos(a)*r;py=.85*r-.34*flight*flight}
     if(style===2){px=Math.cos(a);py=.72*Math.sin(a)}
     if(style===3){const ray=(i%8-3.5)*.34;px=Math.sin(ray)*r;py=Math.cos(ray)*r+.14}
    }
    for(let k=0;k<(flight>.07?3:1);k++){
     const length=scale*(1-.076*k);
     xyz.setXYZ(count,x+length*px,age<.41?y-.29*(1-age/.41)-i*.006:
      y+length*py-.043*(flight-k*.031)**2,length*((i+.5)/42-1));
     color.set(sparkColors[(id+Math.floor(i/18))%5]).lerp(white,k===0?.22:0)
      .multiplyScalar(Math.min(1,(2.36-age)*1.9)*(1-k*.31));
     rgb.setXYZ(count++,color.r,color.g,color.b);
    }
   }
  }
  geo.setDrawRange(0,count);xyz.needsUpdate=true;rgb.needsUpdate=true;
  const tag=close?'dots+led':'led';
  if(gl.domElement.dataset.droneLod!==tag)gl.domElement.dataset.droneLod=tag;
 });
 return <>
  <points ref={formation} geometry={swarm.geo} frustumCulled={false} position={[-.34,0,0]} scale={.50} renderOrder={12}>
   <pointsMaterial size={2.4} color="#ffc956" sizeAttenuation={false} toneMapped={false}/>
  </points>
  <mesh position-x={engaged?.082:0} scale-x={engaged?.62:1} ref={letters} renderOrder={11} scale-y={engaged?.114:384/2048}>
   <planeGeometry/><meshBasicMaterial map={sign.map} toneMapped={false} transparent depthWrite={false}/>
  </mesh>
  <points position-x={engaged?.082:0} scale={engaged?.62:1} ref={near} geometry={sign.dots} renderOrder={12}><pointsMaterial vertexColors size={1.8} sizeAttenuation={false} transparent depthWrite={false} toneMapped={false}/></points>
  <points name={anniversary?'anniversary-sparks':'ceremony-sparks'} geometry={particles.geo} frustumCulled={false} renderOrder={10}><pointsMaterial vertexColors size={3.1} sizeAttenuation={false} toneMapped={false} transparent depthWrite={false}/></points>
 </>
}

// Site stretches the ground plane before rendering. Match its optical axis,
// without moving the camera, adding another render pass or changing controls.
export function FestivalSky({world,time,clock,night}:{world:Journey;time:{current:number};clock:{current:number};night:boolean}){
 const show=world.festival;
 useSyncExternalStore(show.subscribe,show.snapshot);
 const cue=show.active,view=world.get(),winter=world.season==='Đông'&&night;
 const sky=useRef<Group>(null),lunar=useRef<Group>(null),parade=useRef<Group>(null);
 const beat=useRef(0);
 const tools=useMemo(()=>({eye:new Vector3(),forward:new Vector3(),q:new Quaternion(),cam:new PerspectiveCamera()}),[]);
 const scenic=['overview','exterior','rooftop','panorama','flythrough','cutaway'].includes(view.camera)&&!view.surface&&!view.observation;
 const dance=springDance(world.season,world.estate);
 useFrame(()=>{beat.current=world.estate?world.venueMinute*2:clock.current},-1);
 useFrame(({camera,gl,size})=>{
  const on=scenic&&winter&&moonUp(time.current);
  const active=!!cue&&show.active===cue&&scenic&&moonUp(world.city.minute);
  const meta=gl.domElement.dataset;
  const effects=[on?'moon':'day',dance&&scenic?'lions':'quiet',active?wish(cue.pair):''].join('|');
  if(meta.festival!==effects)meta.festival=effects;
  if(!active&&meta.droneLod)delete meta.droneLod;
  if(!on){delete meta.moonHeight;delete meta.reindeer;delete meta.gifts;delete meta.delivery}
  lunar.current!.visible=on;sky.current!.visible=active;
  parade.current!.visible=scenic&&springDance(world.season,world.estate);
  if(!on&&!active)return;
  const {eye,forward,cam,q}=tools;
  eye.copy(camera.position);eye.x*=SITE_SCALE;eye.z*=SITE_SCALE;
  camera.getWorldDirection(forward);forward.x*=SITE_SCALE;forward.z*=SITE_SCALE;
  cam.position.copy(eye);cam.lookAt(forward.add(eye));q.copy(cam.quaternion);
  const h=2*Math.tan((camera as PerspectiveCamera).fov*Math.PI/360);
  const ratio=size.width/Math.max(size.height,1);
  function face(g:Group,dist:number,x:number,y:number,width:number){
   g.position.set(x*h*dist*ratio,y*h*dist,-dist).applyQuaternion(q).add(eye);
   g.quaternion.copy(q);g.scale.setScalar(width*h*dist);
  }
  // Anchor the disc to a celestial altitude. Follow azimuth only. When the
  // camera looks down, the moon must leave the frame with the horizon.
  if(on){
   const disc=lunar.current!,distance=12800;
   const azimuth=Math.atan2(forward.x-eye.x,-(forward.z-eye.z))+Math.atan(.36*h*ratio);
   const altitude=.192;
   disc.position.set(Math.sin(azimuth)*Math.cos(altitude),Math.sin(altitude),-Math.cos(azimuth)*Math.cos(altitude))
     .multiplyScalar(distance).add(eye);
   disc.quaternion.copy(q);disc.scale.setScalar(distance*.205);
   if(meta.moonHeight!==String(Math.round(disc.position.y)))meta.moonHeight=String(Math.round(disc.position.y));
  }
  face(sky.current!,Math.max(14,Math.min(68,eye.length()*.78)),0,active&&cue.id==='engagement'?.419:.375,Math.min(.55*ratio,.72));
 },.8);
 return <>
  <group scale={[1/SITE_SCALE,1,1/SITE_SCALE]}>
   <group ref={lunar}>{winter&&<Moon/>}</group>
   <group name="ceremony-sky" ref={sky}>{cue&&scenic&&<Blessing world={world} engaged={cue.id==='engagement'} anniversary={cue.kind==='Kỷ niệm'} key={cue.id+cue.start} pair={cue.pair}/>}</group>
  </group>
  {winter&&scenic&&<Sleigh time={time} paused={world.paused} unsafe={!!cue}/>}
  <group ref={parade}>{dance&&scenic&&<LionDance clock={beat}/>}</group>
 </>
}
