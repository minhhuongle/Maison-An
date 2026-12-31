import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Color,DoubleSide,Group,InstancedMesh,Object3D,ShaderMaterial,Sphere,Vector3} from 'three';
import {Chibi} from './Shapes';
import {cityBlocks} from './urbanFootprints';
import {houseHeight} from './festival';
import {TRAFFIC_NODES,WORLD_BOUNDS} from './transit';
import {CELLS,type WeatherDirector} from './weather';

type Props={weather:WeatherDirector;low:boolean;people:boolean};
const ice='#edf7ff';
const still=()=>null;
// Three fixed volumes, from street scale to above the city plan camera.
// Vertices stay on the GPU. Adjust visibility, never reallocate for a gust.
const snowVertex=`
uniform float seconds, intensity;
uniform vec2 drift;
attribute float seed;
varying float alpha;
void main(){
  vec3 p=position;
  float height=seed<1.?440.:seed<2.?75.:13.;
  float f=fract(seed);
  p.y=mod(p.y-seconds*(1.15+f+height*.011),height);
  p.xz+=drift*.66+vec2(sin(seconds*.85+seed*157.),cos(seconds*.48+seed*411.))*.56;
  vec4 eye=modelViewMatrix*vec4(p,1.);
  float depth=-eye.z;
  alpha=(1.-smoothstep(intensity*.94,intensity+.001,f))*smoothstep(2.4,10.,depth)*smoothstep(.0,.58,p.y);
  if(abs(p.x)<14. && p.z<7.9 && p.z> -22. && p.y<25.)alpha=0.;
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(1.9+44./max(1.,depth),1.9,5.4);
}`;
const snowFragment=`
varying float alpha;
void main(){
  float a=alpha*(1.-smoothstep(.22,.5,length(gl_PointCoord-.5)));
  if(a<.02)discard;
  gl_FragColor=vec4(.94,.98,1.,a*.87);
}`;

function Snow({weather:w,low}:Pick<Props,'weather'|'low'>){
  const mat=useRef<ShaderMaterial>(null);
  const pool=useMemo(()=>{
    const count=low?11000:24000;
    const positions=new Float32Array(count*3),seeds=new Float32Array(count);
    let seed=999;
    const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const {east,west,north,south}=WORLD_BOUNDS;
    for(let i=0;i<count;i++){
      const layer=i<count*.65?0:i<count*.86?1:2;
      positions.set(layer===0?[west-40+rng()*(east-west+80),rng()*440,north-50+rng()*(south-north+100)]:
        layer===1?[-67+rng()*134,rng()*75,-64+rng()*126]:[-23+rng()*46,rng()*13,6+rng()*26],3*i);
      seeds[i]=layer+rng();
    }
    return {positions,seeds,uniforms:{seconds:{value:0},intensity:{value:0},drift:{value:[0,0]}}};
  },[low]);
  useFrame(()=>{
    if(!mat.current)return;
    mat.current.visible=w.snow>.001;
    pool.uniforms.seconds.value=w.seconds;
    pool.uniforms.intensity.value=w.snow;
    const d=pool.uniforms.drift.value;
    d[0]=w.windX;d[1]=w.windZ;
  });
  return <points name="weather/snow" raycast={still}>
    <bufferGeometry boundingSphere={new Sphere(new Vector3(35,210,-52),540)}>
      <bufferAttribute attach="attributes-position" args={[pool.positions,3]}/>
      <bufferAttribute attach="attributes-seed" args={[pool.seeds,1]}/>
    </bufferGeometry>
    <shaderMaterial ref={mat} transparent depthWrite={false} uniforms={pool.uniforms}
      vertexShader={snowVertex} fragmentShader={snowFragment}/>
  </points>;
}

// Petals are folded around their midrib. Maple lobes form a separate silhouette.
function foliage(spring:boolean){
  const outline=spring?[[0,-.7],[-.36,-.24],[-.41,.18],[-.23,.49],[0,.38],[.23,.49],[.41,.18],[.36,-.24]]:
    [[0,-.68],[-.07,-.23],[-.48,-.26],[-.34,-.1],[-.68,.23],[-.32,.16],[-.36,.43],[-.14,.26],[0,.83],[.14,.26],[.36,.43],[.32,.16],[.68,.23],[.34,-.1],[.48,-.26],[.07,-.23]];
  return new Float32Array(outline.flatMap(([x,z],i)=>{
    const [a,b]=outline[(i+1)%outline.length];
    return [0,0,0,x,.34*Math.abs(x),z,a,.34*Math.abs(a),b];
  }));
}

function batch(){
  const o=new Object3D(),tint=new Color();
  let n=0,mesh:InstancedMesh;
  return {
    start(m:InstancedMesh){mesh=m;n=0;},
    put(x:number,y:number,z:number,a:number,b:number,c:number,color:string,pitch=0,yaw=0,roll=0){
      o.position.set(x,y,z);o.rotation.set(pitch,yaw,roll);o.scale.set(a,b,c);o.updateMatrix();
      mesh.setMatrixAt(n,o.matrix);mesh.setColorAt(n++,tint.set(color));
    },
    finish(){
      mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  };
}
function Surfaces({weather:w}:Pick<Props,'weather'>){
  const ref=useRef<InstancedMesh>(null);
  const b=useMemo(batch,[]);
  const roofs=useMemo(()=>cityBlocks().map(h=>({...h,y:houseHeight(h.seed,h.close)-.884})),[]);
  const next=useRef(-1);
  useFrame(()=>{
    if(!ref.current||next.current>w.seconds&&next.current-w.seconds<.1)return;
    next.current=w.seconds+.08;
    b.start(ref.current);
    const film=w.cover*.065,extent=Math.sqrt(w.cover);
    if(film>.001){
      for(const r of roofs)b.put(r.x,r.y+film/2,r.z,r.w*1.04*extent,film,r.d*1.02*extent,ice);
      for(const {x,front,back} of TRAFFIC_NODES){
        for(const k of [-1,1]){
          const z=k>0?front:back;
          b.put(k*(x+3.2),.023+film/2,(front+back)/2,.78*extent,film,front-back-5,ice);
          b.put(0,.023+film/2,z+k*3.2,x*2-5,film,.78*extent,ice);
        }
      }
    }
    if(w.season==='Đông')for(const r of w.lanes){
      const step=r.length/CELLS;
      for(let i=0;i<CELLS;i++){
        const v=r.cells[i],s=(i+.5)*step;
        if(v<.013)continue;
        const h=v*.107;
        b.put(r.x+r.dx*s,r.y+h/2,r.z+r.dz*s,.98,h,step+.001,ice,0,Math.atan2(r.dx,r.dz));
      }
    }
    b.finish();
  });
  return <instancedMesh name="weather/surfaces" ref={ref} args={[undefined,undefined,roofs.length+180]} boundingSphere={new Sphere(new Vector3(),350)} raycast={still}>
    <boxGeometry/><meshStandardMaterial/>
  </instancedMesh>;
}

// Constrain the flow to pedestrian strips. At ground level the nozzle
// entrains the loose material and feeds a fenced-in collection point.
function GroundEffects({weather:w,low,people}:Props){
  const mesh=useRef<InstancedMesh>(null),b=useMemo(batch,[]);
  const spring=w.season==='Xuân',fall=w.season==='Thu',winter=w.season==='Đông';
  const vertices=useMemo(()=>foliage(spring),[spring]);
  useFrame(({camera})=>{
    if(!mesh.current)return;
    b.start(mesh.current);
    const t=w.seconds;
    const palette=spring?['#ff94ae','#ffe4ec','#ffbdd6']:['#c54016','#ed7121','#ffbd3e'];
    if(spring||fall){
      const count=camera.position.y>115?45:low?112:224;
      for(let i=0;i<count;i++){
        const side=i%2?1:-1,q=i*1.721;
        const h=1-(i*.618+t*(spring?.14:.21)+i%7*.017*t)%1;
        const street=i%4<2,rz=street?15.4:7.98;
        const x=side*(8.5+4.78*Math.sin(q+w.windX*.27+Math.sin(t+q)*.13));
        const z=rz+(street?.89:.57)*Math.sin(q*.39+w.windZ+t*.48);
        const size=(spring?.108:.174)*(1+i%4*.14);
        b.put(x,.11+h*(street?4.2:3.2),z,size,size,size,palette[i%3],q+t,w.windX+q,w.spin+q);
      }
    }
    for(const r of w.lanes){
      const x=r.x+r.dx*r.distance,z=r.z+r.dz*r.distance;
      if(Math.hypot(camera.position.x-x,camera.position.z-z)>100)continue;
      if(winter){
        const pushing=r.working?r.load*.39:0;
        if(pushing)b.put(x+r.dx*.96,r.y+.085,z+r.dz*.96,.79,pushing+.09,.79,ice);
        for(let j=0;j<5&&r.pile>0;j++)
          b.put(r.endX+.19*Math.sin(j*1.3),r.y+.044,r.endZ+.18*Math.cos(j*1.3),.53,(.3+j*.15)*r.pile,.53,ice);
      }else if(spring||fall){
        for(let i=0;i<CELLS*4;i++){
          const quantity=r.cells[i%CELLS];
          if(quantity<(i%13+.2)/14)continue;
          const s=(i%CELLS+.5)*r.length/CELLS;
          b.put(r.x+r.dx*s,r.y+.019,r.z+.41*Math.sin(i*13.6),.14,.097,.14,palette[i%3],.1,i);
        }
        if(r.working&&!r.trim)for(let j=0;j<r.load*52;j++){
          const a=j*2.4;
          b.put(x+r.dx*(.97+.16*Math.sin(a)),r.y+.045+.002*j,z+.23*Math.cos(a),.18,.11,.17,palette[j%3],.18,j);
        }
        const collected=fall?w.lanes[0].pile+w.lanes[1].pile:r.pile;
        if(!fall||r.id==='court')for(let j=0;j<collected*50;j++){
          const a=j*2.4,d=.34*Math.sqrt(j/100);
          b.put(r.endX+d*Math.cos(a),r.y+.034+.003*j,r.endZ+d*Math.sin(a),.22,.13,.2,palette[j%3],.27,j);
        }
      }else{
        for(let i=0;i<CELLS;i++){
          const v=r.cells[i],s=(i+.5)*r.length/CELLS;
          if(v>.03)b.put(r.x+r.dx*s,.086,r.z-.15+.042*Math.sin(i),.74*v,.012,.41*v,'#8e9f9b');
        }
      }
      if(people&&r.working&&!winter&&!r.trim){
        for(let j=0;j<20;j++){
          const u=(t*1.83+j*.173)%1;
          if(fall||spring){
            const s=Math.min(r.length,r.distance+.81+u*1.13);
            b.put(r.x+r.dx*s,r.y+.071+Math.sin(u*Math.PI)*.26,z+.31*Math.sin(j)*u,.13,.13,.12,palette[j%3],u*4,j);
          }else{
            b.put(x+r.dx*(.64+u*.66),r.y+.7+.48*u-1.15*u*u,z-.94*u+.14*u*Math.sin(j),.053,.072,.053,'#68d8f8');
          }
        }
      }
    }
    b.finish();
  });
  return <instancedMesh name="weather/ground" ref={mesh} args={[undefined,undefined,560]} boundingSphere={new Sphere(new Vector3(),235)} raycast={still}>
    {spring||fall?<bufferGeometry><bufferAttribute attach="attributes-position" args={[vertices,3]}/></bufferGeometry>:<icosahedronGeometry args={[.5,1]}/>}
    <meshBasicMaterial side={DoubleSide}/>
  </instancedMesh>;
}

function Worker({weather:w,index}:{weather:WeatherDirector;index:number}){
  const root=useRef<Group>(null),tool=useRef<Group>(null),shears=useRef<Group>(null);
  const branch=useRef<Group>(null),blade=useRef<Group>(null);
  const winter=w.season==='Đông',summer=w.season==='Hạ',spring=w.season==='Xuân';
  useFrame(({camera})=>{
    const actor=root.current,r=w.lanes[index];
    if(!actor)return;
    actor.visible=!!r;
    if(!r)return;
    const x=r.x+r.dx*r.distance,z=r.z+r.dz*r.distance;
    actor.position.set(x,r.y,z);
    actor.visible=camera.position.distanceToSquared(actor.position)<85*85;
    actor.rotation.y=r.trim?Math.atan2(r.endX-x,1):Math.atan2(r.dx,r.dz)+(r.returning?Math.PI:0);
    if(tool.current){
      tool.current.visible=!r.trim;
      tool.current.rotation.x=r.working?Math.sin(w.seconds*5)*.033:-.29;
    }
    if(shears.current)shears.current.visible=!!r.trim;
    if(blade.current)blade.current.rotation.x=.44*Math.sin(9*w.seconds);
    if(branch.current){
      branch.current.position.set(r.endX,1.14,r.endZ+.92);
      branch.current.rotation.y=Math.sign(r.endX)*.71;
      const reach=r.trim?1-r.trim/2.6:r.pruned?1:0;
      branch.current.scale.z=1-.38*reach;
    }
  });
  return <>
    <group ref={root} name={'weather/worker/'+index} visible={false}>
      <Chibi role="technician" animation={()=>{
        const r=w.lanes[index];
        return {state:r?.trim?'CLEAN_ROOM':r?.working?'PUSH_CART':r?.returning?'WALK':'IDLE',speed:r?.returning||r?.working?1.25:0};
      }}/>
      <group ref={tool}>
        {winter?<group>
          {[-1,1].map(k=><mesh key={k} position={[k*.197,.53,.54]} rotation={[-.66,0,0]}>
            <boxGeometry args={[.035,1.03,.035]}/><meshStandardMaterial color="#505661"/>
          </mesh>)}
          <mesh position={[0,.96,.25]}><boxGeometry args={[.55,.055,.06]}/><meshStandardMaterial color="#303947"/></mesh>
          <mesh position={[0,.16,.88]} rotation={[-.28,0,0]}><boxGeometry args={[.87,.29,.081]}/><meshStandardMaterial color="#eb5519"/></mesh>
          <mesh position={[0,.037,.94]}><boxGeometry args={[.89,.046,.14]}/><meshStandardMaterial color="#364353"/></mesh>
        </group>:<group>
          <mesh position={[0,1,.36]}><boxGeometry args={[.49,.062,.065]}/><meshStandardMaterial color="#25333a"/></mesh>
          <mesh position={[.04,.86,.36]}><boxGeometry args={[.32,.29,.34]}/><meshStandardMaterial color={summer?'#259cab':'#ff9619'}/></mesh>
          <mesh position={[.04,summer?.74:.6,.58]} rotation={[summer?1.82:2.26,0,0]}>
            <cylinderGeometry args={[.054,.085,.67,8]}/><meshStandardMaterial color="#263e51"/>
          </mesh>
        </group>}
      </group>
      {spring&&<group ref={shears} position={[0,1,.56]} rotation={[-.33,0,0]}>
        <mesh><boxGeometry args={[.038,.052,.84]}/><meshStandardMaterial color="#cf4230"/></mesh>
        <group ref={blade}><mesh><boxGeometry args={[.044,.038,.84]}/><meshStandardMaterial color="#85959e"/></mesh></group>
      </group>}
    </group>
    {w.season==='Thu'&&index===0&&<group name="weather/leaf-trap" position={[-5.9,.116,15.15]}>
      <mesh><boxGeometry args={[.94,.034,.93]}/><meshStandardMaterial color="#67432b"/></mesh>
      {[-1,1].map(k=><mesh key={k} position={[0,.07,k*.46]}><boxGeometry args={[.96,.12,.048]}/><meshStandardMaterial color="#a57a4d"/></mesh>)}
    </group>}
    {spring&&<group ref={branch}>
      <mesh rotation={[1.26,0,0]}><cylinderGeometry args={[.034,.056,1.17,6]}/><meshStandardMaterial color="#704432"/></mesh>
      {[-1,0,1].map(k=><mesh key={k} position={[k*.117,-.09+k*.06,-.37]}><icosahedronGeometry args={[.173,1]}/><meshStandardMaterial color={k?'#ffb4c9':'#ef779d'}/></mesh>)}
    </group>}
  </>;
}

export function WeatherScene(props:Props){
  const season=props.weather.season;
  return <group name="weather" key={season}>
    {season==='Đông'&&<Snow {...props}/>}
    <Surfaces weather={props.weather}/>
    <GroundEffects {...props}/>
    {props.people&&Array.from({length:season==='Đông'?8:2},(_,i)=><Worker key={i} index={i} weather={props.weather}/>)}
  </group>;
}
