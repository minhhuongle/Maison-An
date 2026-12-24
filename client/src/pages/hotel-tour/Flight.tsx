import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {OrbitControls} from 'three-stdlib';
import {PerspectiveCamera,Vector3,Spherical} from 'three';
import {fitHotel} from './framing';

export type FlightView='hotel'|'car'|'drive'|'street'|'rear'|'district'|'roof'|'terrace';
export function Flight({view}:{view:FlightView}){
  const {gl,camera,size,scene,invalidate}=useThree();
  const lens=camera as PerspectiveCamera;
  const orbit=useMemo(()=>new OrbitControls(lens),[lens]);
  const flight=useMemo(()=>({eye:new Vector3(),aim:new Vector3(),arc:new Spherical(),dest:new Spherical(),delta:new Vector3()}),[]);
  const manual=useRef(false);
  useEffect(()=>{
    const grab=()=>{manual.current=true;};
    orbit.connect(gl.domElement);orbit.enablePan=false;orbit.enableDamping=true;
    orbit.addEventListener('start',grab);
    orbit.addEventListener('change',invalidateFrame);
    function invalidateFrame(){invalidate();}
    return ()=>{orbit.removeEventListener('start',grab);orbit.removeEventListener('change',invalidateFrame);orbit.dispose();};
  },[orbit,gl,invalidate]);
  const initialized=useRef(false);
  useLayoutEffect(()=>{
    const {aim,eye}=flight;
    const ratio=size.width/size.height;
    lens.fov=41;lens.updateProjectionMatrix();
    fitHotel(eye,aim,.61,.43,ratio,lens.fov);
    if(view==='rear'||view==='district'){
      if(view==='rear'){aim.set(-5,4,-6);eye.set(19,24,-42);}
      else{aim.set(-4,1,-3);eye.set(-33,70,-69);}
      eye.sub(aim).multiplyScalar(Math.max(1,1.32/ratio)).add(aim);
    }
    if(view==='drive'){aim.set(0,2,7);eye.set(-7,6.8,17.6);}
    if(view==='car'){aim.set(0,.84,9.46);eye.set(5,4.87,15);}
    if(view==='street'){aim.set(0,5,5);eye.set(18,7,26);}
    if(view==='roof'){aim.set(0,15.7,0);eye.set(9,36,15);}
    if(view==='terrace'){aim.set(1,16.6,1);eye.set(-9,21,12);}
    orbit.minDistance=view==='car'?6:view==='terrace'?13:view==='roof'?18:view==='drive'?14:24;
    orbit.maxDistance=Math.max(115,eye.distanceTo(aim)*1.8);
    orbit.maxPolarAngle=view==='car'?1.48:view==='drive'?1.37:1.45;
    if(!initialized.current||matchMedia('(prefers-reduced-motion: reduce)').matches){
      lens.position.copy(eye);orbit.target.copy(aim);initialized.current=true;
    }
    manual.current=false;invalidate();
  },[view,lens,orbit,flight,size.width,size.height,invalidate]);
  useFrame((_,dt)=>{
    const {eye,aim,arc,dest,delta}=flight;
    if(!manual.current){
      if(view==='car'){
        const car=scene.getObjectByName('arrival-car');
        aim.x=car?.position.x??0;aim.z=car?.position.z??9.46;eye.x=aim.x+5;
      }
      const k=1-Math.exp(-5*dt);
      arc.setFromVector3(delta.subVectors(lens.position,orbit.target));
      dest.setFromVector3(delta.subVectors(eye,aim));
      arc.theta+=k*Math.atan2(Math.sin(dest.theta-arc.theta),Math.cos(dest.theta-arc.theta));
      arc.phi+=k*(dest.phi-arc.phi);arc.radius+=k*(dest.radius-arc.radius);
      orbit.target.lerp(aim,k);lens.position.setFromSpherical(arc).add(orbit.target);
    }
    orbit.update();
  });
  return null;
}
