import {isRfOpen} from './hotelHours';
import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Color,Frustum,InstancedMesh,Matrix4,Object3D,Sphere,Vector3} from 'three';
import type {Journey} from './journey';
import type {Sprite} from './cityLife';
import {RecoveryPlant} from './RecoveryPlant';
import {level,terraceFront,storyBuilding} from './building';

const roofY=level(5).elevation;
const [poolX,poolZ,poolW,poolD]=storyBuilding.rooftop.pool;

const navy='#192f47',charcoal='#24333f',orange='#ff881f',mint='#08a897',reflector='#f3ecad';
const fabrics=['#ae4462','#284da1','#15847a','#ec9b2a','#754392','#df5e46'];
const hair=['#3b2528','#281d25','#834323'];
const skin=['#f2c393','#c18461','#e9a97d'];
const sphere=new Sphere(new Vector3(0,10,-52),295);
const noHit=()=>null;

function pool(){
  const matrix=new Object3D(),color=new Color();
  let n=0,mesh:InstancedMesh;
  return {
    start(m:InstancedMesh){mesh=m;n=0;},
    add(x:number,y:number,z:number,w:number,h:number,d:number,tone:string,yaw=0,pitch=0){
      matrix.position.set(x,y,z);matrix.rotation.set(pitch,yaw,0,'YXZ');matrix.scale.set(w,h,d);matrix.updateMatrix();
      mesh.setMatrixAt(n,matrix.matrix);mesh.setColorAt(n++,color.set(tone));
    },
    finish(){
      mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  };
}

// One pair of dynamic buffers, independent of the number of visible agents.
// All tests happen in plan space, before Site applies the presentation scale.
function painter(){
  const boxes=pool(),round=pool(),clip=new Frustum(),transform=new Matrix4(),bound=new Sphere(new Vector3(),2.55);
  const eye=new Vector3();
  let x=0,y=0,z=0,yaw=0,c=0,s=0,near=false;
  function focus(a:number,b:number,d:number,facing:number){
    x=a;y=b;z=d;yaw=facing;c=Math.cos(yaw);s=Math.sin(yaw);
    bound.center.set(x,y+.87,z);
    const distance=bound.center.distanceToSquared(eye);
    near=distance<42*42;
    return distance<142*142&&clip.intersectsSphere(bound);
  }
  function piece(u:number,h:number,v:number,w:number,b:number,d:number,tint:string,ball=false,pitch=0){
    (ball?round:boxes).add(x+u*c+v*s,y+h,z+v*c-u*s,w,b,d,tint,yaw,pitch);
  }
  function person(id:number,coat:string,step:number,worker=false,busy=false){
    const skinTone=skin[id%3];
    piece(0,.89,0,.46,.67,.37,coat,true);
    piece(0,1.48,0,.62,.72,.59,skinTone,true);
    piece(0,1.67,-.038,.65,.44,.62,worker?orange:hair[id%3],true);
    for(const k of [-1,1]){
      piece(.114*k,.31,.075*k*step,.155,.54,.17,navy,false,-step*k*.33);
      if(!near)continue;
      piece(.114*k,.076,.13*k*step+.03,.18,.146,.27,charcoal,true);
      piece(.24*k,.91,busy?.124:-step*k*.07,.134,.46,.16,coat,true,busy?-1.07:step*k*.36);
      piece(.24*k,busy?.82:.699,busy?.307:-step*k*.14,.134,.144,.146,skinTone,true);
      piece(k*.115,1.47,.276,.056,.094,.044,charcoal,true);
      piece(k*.185,1.38,.228,.087,.049,.048,'#e97971',true);
    }
    if(!near)return;
    piece(0,1.36,.287,.058,.02,.019,'#944537');
    if(worker){
      piece(0,1.651,.22,.63,.064,.39,orange,true);
      for(const h of [.8,.96])piece(0,h,0,.465,.062,.382,reflector,true);
    }else piece(.074,1.038,.16,.091,.071,.026,reflector);
  }
  function actor(a:Sprite,time:number,section:boolean){
    const onDeck=section&&a.place==='rooftop';
    if(onDeck&&(Math.abs(a.x)>11.85||a.z>terraceFront-.38||
      Math.abs(a.x-poolX)<poolW/2+.18&&Math.abs(a.z-poolZ)<poolD/2+.18))return;
    if(!focus(a.x,onDeck?roofY:a.y,a.z,a.yaw))return;
    const passenger='phase' in a;
    const uniform=a.place==='plant'?mint:a.place==='police'?navy:a.place==='hospital'?'#5fcbd2':a.place==='market'?'#ef752a':'#246377';
    person(a.id,passenger?fabrics[a.id%6]:uniform,a.walking?Math.sin(time*7+a.id):0,!passenger&&a.place==='plant',!a.walking&&!passenger);
    if(near&&passenger)piece(.31,.54,-.04,.24,.45,.28,'#994f2b');
  }
  return {
    draw(world:Journey,camera:import('three').Camera,block:InstancedMesh,orb:InstancedMesh,section:boolean){
      const city=world.city,t=city.seconds,mode=world.get().camera;
      if(camera.position.y>180){
        block.count=orb.count=0;
        return;
      }
      camera.updateMatrixWorld();
      clip.setFromProjectionMatrix(transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      eye.copy(camera.position);boxes.start(block);round.start(orb);
      for(const a of city.staff){
        if(a.place==='rooftop'&&!isRfOpen(city.minute))continue;
        if(a.place==='land')continue; // LandOffice uses its existing named rigs.
        if(a.place==='airport'||a.place==='rail'||a.place==='coach'||a.place==='marina'){
          if(mode!==a.place)continue;
        }
        actor(a,t,section);
      }
      for(const a of city.visitors){
        if(a.phase==='ride'||a.phase==='custody'||a.phase==='platform'&&a.from!==mode)continue;
        actor(a,t,section);
      }
      for(const r of city.bins){
        if(r.state==='rest')continue;
        if(focus(r.x,.13,r.z,r.yaw))person(r.i,orange,r.walking?Math.sin(t*7+r.i):0,true,r.state!=='home');
        if(focus(r.binX,.13,r.binZ,r.yaw)){
          const lift=Math.sin(Math.PI*r.tip),angle=lift*1.92;
          const cos=Math.cos(angle),sin=Math.sin(angle);
          const pivot=(u:number,h:number,v:number,w:number,b:number,d:number,tint:string,ball=false)=>{
            piece(u,.46+.65*lift+(h-.46)*cos-v*sin,.35*lift+v*cos+(h-.46)*sin,w,b,d,tint,ball,angle);
          };
          pivot(0,.46,0,.58,.76,.61,mint);
          pivot(0,.85,-.31,.636,.07,.08,navy);
          pivot(0,.77,-.37,.64,.071,.079,navy);
          for(const k of [-1,1])pivot(k*.238,.113,-.147,.126,.208,.205,charcoal,true);
          pivot(0,.56,-.31,.409,.132,.025,reflector);
          for(let j=0;j<r.fill;j++)pivot((j-1)*.152,.922,j%2?.111:-.09,.365,.33,.32,charcoal,true);
          if(r.load==='DUMPING'&&lift>.45){
            const drop=(r.tip*4)%1;
            piece(0,.99-.61*drop,.73+drop*.45,.44,.36,.4,charcoal,true);
          }
        }
        for(let j=1;j<=r.trash;j++){
          const u=(4-j)/3.2;
          if(focus(r.bay+(r.target-r.bay)*u,.106,r.lane,0)){
            piece(0,.18,0,.39,.42,.37,navy,true);
            piece(0,.389,0,.12,.086,.13,orange);
          }
        }

      }
      boxes.finish();round.finish();
    }
  };
}

export function UrbanOperations({world,people,section}:{world:Journey;people:boolean;section:boolean}){
  const blocks=useRef<InstancedMesh>(null),orbs=useRef<InstancedMesh>(null);
  const draw=useMemo(painter,[]);
  useFrame(({camera})=>{
    if(people&&blocks.current&&orbs.current)draw.draw(world,camera,blocks.current,orbs.current,section);
  });
  return <>
    <RecoveryPlant world={world} cut={world.get().camera==='plant'&&world.get().section==='cut'}/>
    {people&&<group name="city/workforce">
      <instancedMesh ref={blocks} raycast={noHit} boundingSphere={sphere} args={[undefined,undefined,512]}>
        <boxGeometry/><meshStandardMaterial/>
      </instancedMesh>
      <instancedMesh ref={orbs} raycast={noHit} boundingSphere={sphere} args={[undefined,undefined,1536]}>
        <icosahedronGeometry args={[.5,1]}/><meshStandardMaterial/>
      </instancedMesh>
    </group>}
  </>;
}
