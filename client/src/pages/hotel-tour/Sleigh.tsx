import {SeasonModel} from './SeasonModel';
import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Color,Group,InstancedMesh,Mesh,Object3D,Vector3} from 'three';
import {SetPieces,type Pieces} from './SetPieces';
import {giftAt,leg,maxActiveGifts,sleighPose,moonUp} from './festival';
import {mod} from './transit';
import {SITE_SCALE} from './building';
const ignorePick=()=>{};
const gold='#F59E0B',red='#DC2626',snow='#fffaeb',coal='#2c1b20';
function sled(p:Pieces){
 p.add('box',[0,.11,0],[3.12,.62,1.63],red);
 for(const s of [-1,1]){
  p.add('box',[0,-.48,s*.68],[3.46,.086,.08],gold);
  for(let i=0;i<16;i++){
   const a=i*.155;
   p.add('box',[1.73+.41*Math.sin(a),-.07-.41*Math.cos(a),s*.68],[.093,.085,.086],gold,[0,0,a]);
  }
  for(const k of [-1,1])p.add('box',[k*.98,-.29,s*.68],[.1,.46,.08],gold);
  p.add('box',[-.06,.52,s*.83],[3,.36,.11],red);
  p.add('box',[-.06,.73,s*.83],[3,.088,.14],gold);
  for(let i=0;i<16;i++)p.ball(-1.43+i*.195,.617,s*.904,.086,i%2?'#ffd783':snow,true);
 }
 p.add('leaf',[-.94,1.13,0],[1.39,1.64,1.51],'#ac713a');
 p.add('drum',[-.97,1.84,0],[.41,.14,.4],gold);
 p.add('cone',[-.97,2,0],[.54,.39,.53],'#ad7843',[0,0,Math.PI]);
}
function santa(p:Pieces){
 p.add('leaf',[.46,1,0],[1.11,1.39,1.21],red);
 p.ball(.46,1.97,0,1.07,'#ffca92');
 p.add('cone',[.36,2.87,0],[1.15,1.05,1.14],red,[0,0,.39]);
 p.ball(.16,3.38,0,.27,snow);
 p.add('drum',[.46,2.39,0],[1.21,.22,1.23],snow);
 for(let i=-3;i<=3;i++)p.ball(.79,1.61+.059*Math.abs(i),i*.16,.49,snow);
 p.ball(1.04,1.96,0,.245,'#e87b5c');
 for(const k of [-1,1]){
  p.ball(.96,2.12,k*.22,.096,coal);
  if(k===1)continue;
  p.add('leaf',[1.04,1.31,k*.48],[1,.4,.39],red,[0,0,.23]);
  p.ball(1.53,1.42,k*.48,.35,snow);
 }
 for(const list of p.groups.values())for(const part of list){part.at[0]-=.46;part.at[1]-=.52}
}
function gait(t:number,n:number){return t*5+Math.floor(n/2)*1.21+(n%2)*.49}
export const herd=Array.from({length:12},(_,i)=>({x:3.1+Math.floor(i/2)*2.18,z:i%2?.83:-.83}));
const wrap=['#DC2626','#16A34A','#F59E0B'];
export function Sleigh({time,paused,unsafe}:{time:{current:number};paused:boolean;unsafe:boolean}){
 const driver=useRef<Group>(null),arm=useRef<Group>(null),nose=useRef<Mesh>(null),trail=useRef<InstancedMesh>(null);
 const phase=useRef(0),bank=useRef(0);
 const train=useRef<Group>(null),deer=useRef<InstancedMesh>(null),parcels=useRef<Group>(null);
 const tools=useMemo(()=>({obj:new Object3D(),tint:new Color(),v:new Vector3()}),[]);
 const last=useRef(-Infinity),skip=useRef(-1),since=useRef(-1);
 useFrame(({gl,camera})=>{
  const t=mod(time.current-1080,1440)*2+55,data=gl.domElement.dataset,car=train.current!,animals=deer.current!;
  const {obj,tint,v}=tools;
  const blocked=unsafe||!moonUp(time.current);
  const jump=last.current!==-Infinity&&(t<last.current||t-last.current>3);
  last.current=t;
  if(jump||blocked){skip.current=Math.floor(t/leg);since.current=t}
  const pose=sleighPose(t);
  car.position.set(pose.x,pose.y,pose.z);car.rotation.y=pose.yaw;
  // Keep the complete train away from the active sight line and moon.
  let occluded=blocked||jump;
  for(const d of [0,4,8,12,16,20]){
   v.set(pose.x+d*Math.cos(pose.yaw),pose.y,pose.z-d*Math.sin(pose.yaw)).project(camera);
   if(v.z<1&&v.z>-1&&v.x>.56&&v.x<1.09&&v.y>.51&&v.y<1.08)occluded=true;
  }
  car.visible=!occluded;
  if(data.delivery!==String(Math.floor(t/leg)))data.delivery=String(Math.floor(t/leg));
  if(occluded)skip.current=Math.floor(t/leg);
  let count=0;
  parcels.current!.children.forEach((gift,i)=>{
   const drop=giftAt(t,i);
   gift.visible=false;
   if(!drop||blocked||drop.step<=skip.current||drop.step*leg<=since.current)return;
   gift.visible=true;count++;
   gift.position.set(drop.x,drop.y,drop.z);gift.rotation.set(.42*drop.age,drop.age,.28*drop.age);
  });
  if(data.gifts!==String(count))data.gifts=String(count);
  if(data.reindeer!==(car.visible?'12':'0'))data.reindeer=car.visible?'12':'0';
  if(occluded||paused&&phase.current===t&&(!animals||animals.userData.at===t))return;
  phase.current=t;
  if(animals)animals.userData.at=t;
  bank.current=Math.sin(sleighPose(t+.31).yaw-pose.yaw)*.45;
  if(driver.current)driver.current.rotation.set(bank.current,0,.09*Math.sin(t*3));
  if(arm.current)arm.current.rotation.set(.31,0,-.46+.54*Math.sin(t*4));
  const glow=trail.current!;
  let m=0;
  function accent(x:number,y:number,z:number,w:number,h:number,d:number,c:string,roll=0){
   obj.position.set(x,y,z);obj.rotation.set(0,0,roll);obj.scale.set(w,h,d);obj.updateMatrix();
   glow.setMatrixAt(m,obj.matrix);glow.setColorAt(m++,tint.set(c));
  }
  let i=0;
  function piece(x:number,y:number,z:number,w:number,h:number,d:number,c:string,roll=0){
   obj.position.set(x,y,z);obj.rotation.set(0,0,roll);obj.scale.set(w,h,d);obj.updateMatrix();
   animals.setMatrixAt(i,obj.matrix);animals.setColorAt(i++,tint.set(c));
  }
  herd.forEach(({x,z},n)=>{
   const phase=gait(t,n),y=.54+.123*Math.cos(phase),fur=n%3?'#a86136':'#c98344';
   const nod=.12*Math.sin(phase+.65);
   const hx=x+.68-.35*nod,hy=y+.72+nod;
   if(n===10)nose.current!.position.set(hx+.359,hy-.045,z);
   if(animals){
    piece(x,y,z,1.38,.75,.65,fur,.068*Math.sin(phase));
    piece(x+.49,y+.31,z,.47,.98,.461,fur,-.42+nod);
    piece(hx,hy,z,.73,.51,.49,fur,nod);
    piece(hx+.21,hy-.09,z,.41,.27,.38,'#ebb579',nod);
    if(n!==10)piece(hx+.36,hy-.045,z,.158,.144,.155,coal);
    piece(x+.52,y+.37,z,.571,.162,.52,red,.41);
    piece(x+.74,y+.29,z,.13,.13,.13,gold);
    piece(x-.683,y+.11,z,.336,.232,.207,snow,.32+nod*2);
    for(const k of [-1,1]){
     piece(hx+.118,hy+.064,z+k*.221,.096,.098,.077,coal);
     piece(hx-.22,hy+.13,z+k*.203,.29,.134,.107,fur,-.56);
     const az=z+k*.146;
     piece(hx-.19,hy+.418,az,.081,.724,.092,gold,.44);
     for(let tine=0;tine<3;tine++){
      piece(hx-.049-tine*.077,hy+.357+tine*.154,az,.067,.279,.073,gold,-.72);
     }
     for(const side of [-1,1]){
      // Forward kinematics in the sagittal plane, knee anchored to the hip.
      const cycle=phase+(k<0?Math.PI:0)+side*.73;
      const thigh=.79*Math.sin(cycle)+k*.11;
      const shin=thigh-k*(.45+.62*Math.max(0,Math.cos(cycle)));
      const ax=x+k*.422,ay=y-.146,az=z+side*.174;
      const bx=ax+.39*Math.sin(thigh),by=ay-.39*Math.cos(thigh);
      const cx=bx+.366*Math.sin(shin),cy=by-.366*Math.cos(shin);
      piece((ax+bx)/2,(ay+by)/2,az,.198,.476,.177,fur,thigh);
      piece((bx+cx)/2,(by+cy)/2,az,.109,.44,.11,'#713d2c',shin);
      piece(cx+.018,cy,az,.159,.142,.148,coal,shin);
     }
    }
   }
   const previous=n<2?1.41:herd[n-2].x+.49;
   const y0=n<2?.78:.86+.123*Math.cos(gait(t,n-2));
   let px=previous,py=y0;
   for(let j=1;j<=6;j++){
    const f=j/6,nx=previous+f*(x+.49-previous),ny=y0+(y+.32-y0)*f-.135*Math.sin(Math.PI*f);
    accent((px+nx)/2,(py+ny)/2,z,Math.hypot(nx-px,ny-py)+.05,.043,.043,gold,Math.atan2(ny-py,nx-px));
    px=nx;py=ny;
   }
  });
  for(let j=0;j<42;j++){
   const f=(t*.53+j*.618)%1,sz=.087*(1-f);
   accent(-1.42-4.6*f,.03+Math.sin(j*3.3)*.59-f*.48,Math.sin(j*5.1)*.78,sz*1.7,sz,sz,j%3?snow:'#ffca6d');
  }
  glow.instanceMatrix.needsUpdate=true;
  if(glow.instanceColor)glow.instanceColor.needsUpdate=true;
  if(animals){
   animals.count=i;animals.instanceMatrix.needsUpdate=true;
   if(animals.instanceColor)animals.instanceColor.needsUpdate=true;
  }
 });
 return <group name="winter-delivery">
  <group ref={train} scale={1.35} visible={false}>
   <SeasonModel id="santa_sleigh" size={3.84} pose={obj=>{
    obj.position.y=1.31;obj.rotation.x=bank.current;return phase.current;
   }}>
    <SetPieces name="runners" build={sled}/>
    <group ref={driver} position={[.46,.52,0]}>
     <SetPieces name="Father Christmas" build={santa}/>
     <group position={[.11,.81,.48]} ref={arm}>
      <mesh position-y={.34}><capsuleGeometry args={[.138,.46,4,10]}/><meshStandardMaterial color={red}/></mesh>
      <mesh position-y={.674}><sphereGeometry args={[.17,9,7]}/><meshStandardMaterial color={snow}/></mesh>
     </group>
    </group>
   </SeasonModel>
   <SeasonModel id="reindeer" size={1.87} count={herd.length} pose={(obj,i)=>{
    const g=gait(phase.current,i);
    obj.position.set(herd[i].x,.71+.123*Math.cos(g),herd[i].z);
    obj.rotation.z=.065*Math.sin(g);
    return g/5;
   }}>
    <instancedMesh ref={deer} args={[undefined,undefined,36*herd.length]} frustumCulled={false}>
     <sphereGeometry args={[.5,9,6]}/><meshStandardMaterial roughness={.77} emissive="#ffe4b8" emissiveIntensity={.06}/>
    </instancedMesh>
   </SeasonModel>
   <mesh ref={nose}><sphereGeometry args={[.11,10,8]}/><meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={2.1}/></mesh>
   <instancedMesh ref={trail} args={[undefined,undefined,114]} frustumCulled={false}>
    <sphereGeometry args={[.5,7,5]}/><meshBasicMaterial toneMapped={false}/>
   </instancedMesh>
  </group>
  <group ref={parcels}>{wrap.slice(0,maxActiveGifts).map(c=><group key={c} visible={false} scale={[1/SITE_SCALE,1,1/SITE_SCALE]}>
   <mesh raycast={ignorePick}><boxGeometry args={[.79,.79,.79]}/><meshBasicMaterial color={c}/></mesh>
   {[0,1].map(k=><mesh raycast={ignorePick} key={k} rotation-z={k*Math.PI/2}><boxGeometry args={[.13,.81,.81]}/><meshBasicMaterial color={gold}/></mesh>)}
  </group>)}</group>
 </group>
}
