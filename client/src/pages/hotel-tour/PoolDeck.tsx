import {Chibi} from './Shapes';
import {useHotelShift} from './HotelSchedule';
import {Conservatory} from './Conservatory';
import type {Journey} from './journey';
import {useMemo} from 'react';
import {storyBuilding as b,terraceFront,poolFront} from './building';
import {Label} from './BuildingInterior';
import {SetPieces,type Pieces} from './SetPieces';
import {useFrame} from '@react-three/fiber';
import {Vector2} from 'three';
import {Tube,SoftBox as Box} from './Shapes';
import {poolSteps,poolDepth} from './interactions';

export const POOL_WATER_Y=poolDepth.water;
const {chairs,parasolZ,parasolSpan,pool:[cx,cz,width,depth]}=b.rooftop;
function fittings(p:Pieces,winter:boolean,shade:boolean){
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,tilt=0)=>p.add('box',[x,y,z],[w,h,d],c,[tilt,0,0]);
 const brass='#bb9053',wood='#85533b';
 for(const [i,x] of chairs.entries()){
  box(x,.215,1.38,.68,.16,1.64,wood);
  box(x,.34,1.38,.62,.145,1.56,'#fff1d9');
  box(x,.47,.83,.63,.14,.54,'#fffaed',.44);
  box(x,.423,1.83,.6,.035,.32,i%2?'#385e63':'#b68753');
  if(i===0)continue;
  const u=x-1.2;
  p.add('drum',[u,.23,parasolZ],[.09,.46,.09],brass);
  p.add('drum',[u,.48,parasolZ],[.57,.064,.57],'#f9e7c6');
  if(i%2){
   p.add('drum',[u,1.19,parasolZ],[.055,2.38,.055],wood);
   const span=i===1&&!shade?.43:parasolSpan;
   p.add('cone',[u,2.42,parasolZ],[span,span<1?1.53:.57,span],'#fffdf1');
   p.ball(u,2.73,parasolZ,.116,brass);
  }
 }
 for(const side of [-1,1])box(0,.065,cz+side*(depth/2+.065),width+.32,.114,.126,side>0?'#7dd7db':'#ffefd4');
 for(let i=-10;i<=10;i++)box(i,.54,terraceFront-.14,.034,1.08,.04,brass);
 // Project the infinity edge beyond the original parapet on tapered brackets.
 const edge=terraceFront-.14;
 box(0,-.56,(5.9+terraceFront)/2,24.4,.72,terraceFront-5.9,'#f3e5cb');
 box(0,-.19,edge,24.41,.26,.29,'#bf9354');
 box(0,1.06,edge,24.31,.055,.07,brass);
 box(0,-.04,(terraceFront+poolFront)/2,24.4,.08,terraceFront-poolFront,'#cca87d');
 for(const side of [-1,1]){
  box(side*11.16,-.05,(5.99+poolFront)/2,2.08,.1,poolFront-5.99,'#cfa579');
  box(side*12.14,1.06,(edge+5.95)/2,.064,.06,edge-5.95,brass);
  box(side*(width/2+.068),.044,cz,.135,.088,depth, '#e0f8ee');
  for(let i=0;i<4;i++)box(side*12.14,.52,5.97+i*(edge-5.97)/3,.053,1.04,.053,brass);
  for(let i=0;i<6;i++){
   const x=side*(1+i*2);
   box(x,-1.53,8.29,.16,.28,5.33,'#b1905b',-.29);
   p.ball(x,-.18,terraceFront+.016,.09,'#ffe7a5',true);
  }
 }
 if(winter){
  for(const x of [-11.39,-10.71])box(x,.51,3.12,.046,1.02,.053,brass);
  box(-11.05,.94,3.12,1.98,.41,.08,brass);
 }
}
// Single depth-writing surface in every camera, including the winter closure.
// Light and the swimmer's wake are computed on the surface, never coplanar strips.
function Water({world,winter}:{world:Journey;winter:boolean}){
 const uniforms=useMemo(()=>({phase:{value:0},swimmer:{value:new Vector2()},cold:{value:0}}),[]);
 useFrame(()=>{
  uniforms.phase.value=world.estate?world.venueMinute*2:world.seconds;
  uniforms.cold.value=winter?1:0;
  const [x,z]=world.actor.at;
  if(world.get().water)uniforms.swimmer.value.set(x-cx,cz-z);
  else uniforms.swimmer.value.set(100,100);
 });
 return <mesh frustumCulled={false} name="RF-water" position={[cx,POOL_WATER_Y,cz]} rotation-x={-Math.PI/2} castShadow={false} receiveShadow={false}>
  <planeGeometry args={[width,depth]}/>
  <shaderMaterial uniforms={uniforms} toneMapped={false}
   vertexShader={`varying vec2 p;varying vec2 v;
    void main(){p=position.xy;v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
   fragmentShader={`varying vec2 p;varying vec2 v;
    uniform float phase,cold;uniform vec2 swimmer;
    void main(){
     float t=phase*.69;
     vec2 q=p+vec2(.31*sin(p.y*2.+t),.27*cos(p.x*1.3-t));
     float a=sin(q.x*1.65+q.y*2.7+t)+cos(q.y*4.3-q.x*.8-t*.7);
     float b=sin(q.y*3.4+q.x*2.2-t*.45)+cos(q.x*3.7+t);
     float ripple=pow(max(0.,.25*(a+b)),5.);
     float edge=min(min(v.x,1.-v.x)*2.3,min(v.y,1.-v.y));
     vec3 color=mix(vec3(.055,.647,.914),vec3(.024,.714,.831),smoothstep(.0,.92,v.x+.13*a));
     color+=vec3(.018,.11,.06)*(1.-v.y)+.018*a+.012*b;
     color+=vec3(.31,.24,.19)*(ripple+.45*exp(-edge*19.));
     float r=length(p-swimmer);
     color+=.22*exp(-2.1*r)*(.5+.5*cos(24.*r-5.*t));
     gl_FragColor=vec4(color*mix(1.,.81,cold),1.);
    }`}/>
 </mesh>;
}
function PoolSteps(){
 const {rooftop}=b, bronze='#bb9053',x=cx,z=cz;
 return <group position={[cx,0,cz]}>
    {[-.31, .31].map((q) => <group key={q} position={[rooftop.ladder[0] - x, 0, rooftop.ladder[1] - z + q]}>
      <Tube at={[-.12, .302, 0]} size={[.064, .61, .064]} color={bronze} />
      <Tube at={[.185, .185, 0]} size={[.064, .82, .064]} color={bronze} />
      <Box at={[.04, .59, 0]} size={[.354, .059, .065]} color={bronze} />
    </group>)}
    {poolSteps.map((step) => <Box key={step.y} at={[rooftop.ladder[0] - x + step.x,step.y,rooftop.ladder[1] - z]} size={[step.width,.074,.62]} color="#c1c9b2" />)}
  </group>;
}
export function PoolDeck({world,winter,shade=true,overview=false}:{world:Journey;winter:boolean;shade?:boolean;overview?:boolean}){
 const {rfOpen}=useHotelShift();
 const build=useMemo(()=>(p:Pieces)=>fittings(p,winter,shade),[winter,shade]);
 return <group name={winter?'RF-closed':'RF-open'}>
  <Conservatory world={world} overview={overview}/>
  <SetPieces build={build} name="Pool deck" alwaysVisible={world.get().camera==='panorama'&&world.get().section==='cut'}/>
  {[-1,1].map(k=><mesh frustumCulled={false} key={k} position={[k*12.14,.54,(terraceFront-.14+5.95)/2]}><boxGeometry args={[.035,1.04,terraceFront-.14-5.95]}/><meshStandardMaterial transparent depthWrite={false} opacity={.24} color="#a0eaf1"/></mesh>)}
  <mesh frustumCulled={false} position={[cx,.54,terraceFront-.14]}><boxGeometry args={[24.28,1.04,.041]}/><meshStandardMaterial transparent depthWrite={false} opacity={.25} color="#a0eaf1"/></mesh>
  <Water world={world} winter={winter}/>
  {winter&&<mesh name="RF-winter-cover" frustumCulled={false} position={[cx,POOL_WATER_Y+.036,cz]}>
    <boxGeometry args={[width,.026,depth]}/>
    <meshStandardMaterial color="#ed83ad" roughness={.79} emissive="#54203b" emissiveIntensity={.28}/>
  </mesh>}
  {rfOpen&&[-1,1].map(side=><group key={side} name="RF-visitor" userData={{ambient:winter?undefined:'pool'}} position={[side*10.96,.025,5.38]}
    rotation={[0,-side*1.25,0]} scale={.84}>
    <Chibi role="guest" idleSeed={winter?undefined:side+4} playbackRate={()=>winter||world.paused?0:world.visitRate} styleId={side+4} shadow={false} animation={()=>({state:'IDLE'})}/>
  </group>)}
  <PoolSteps/>
  {winter&&<Label text="Không phục vụ dịch vụ hồ bơi" at={[-11.05,.94,3.066]} rotation={[0,Math.PI,0]} width={1.94} height={.34}/>}
 </group>
}
