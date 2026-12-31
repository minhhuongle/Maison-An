import {useEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import type {PerspectiveCamera} from 'three';
import {TourMotion,tourLens} from './tourCamera';

// Each rig owns one set of keys, scoped to its focused WebGL canvas.
export function useTourMotion(tour:boolean,enabled:boolean,interrupt:()=>void){
  const {camera:lens,gl,invalidate}=useThree();
  const canvas=gl.domElement,camera=lens as PerspectiveCamera;
  const motion=useMemo(()=>new TourMotion(),[]);
  const cancel=useRef(interrupt);
  cancel.current=interrupt;
  useEffect(()=>{
    if(!tour)return;
    const lost=()=>{motion.clear();cancel.current();};
    canvas.addEventListener('webglcontextlost',lost);
    const old=camera.far,near=camera.near;
    camera.far=tourLens.far;
    camera.updateProjectionMatrix();
    return ()=>{
      canvas.removeEventListener('webglcontextlost',lost);
      camera.near=near;camera.far=old;camera.updateProjectionMatrix();
    };
  },[tour,camera,canvas,motion]);
  useEffect(()=>{
    if(!tour||!enabled)return;
    const clear=()=>motion.clear();

    const down=(event:KeyboardEvent)=>{
      if(document.activeElement!==canvas||event.isComposing||event.ctrlKey||event.altKey||event.metaKey)return;
      if(!motion.press(event.key.toLowerCase(),event.shiftKey,event.repeat))return;
      event.preventDefault();
      event.stopPropagation();
      if(!event.repeat){
        cancel.current();
        invalidate();
      }
    };
    const up=(event:KeyboardEvent)=>motion.release(event.key.toLowerCase());
    canvas.addEventListener('keydown',down);
    canvas.addEventListener('keyup',up);
    canvas.addEventListener('blur',clear);

    window.addEventListener('blur',clear);
    document.addEventListener('visibilitychange',clear);
    return ()=>{
      clear();
      canvas.removeEventListener('keydown',down);
      canvas.removeEventListener('keyup',up);
      canvas.removeEventListener('blur',clear);

      window.removeEventListener('blur',clear);
      document.removeEventListener('visibilitychange',clear);
    };
  },[motion,canvas,tour,enabled,invalidate]);

  // Keep enough depth precision for road paint and pavements from altitude.
  // Run after the camera move and before Site applies its horizontal scale.
  useFrame(()=>{
    if(!tour)return;
    const near=Math.max(.08,(camera.position.y-70)*.045);
    if(Math.abs(camera.near-near)>.001){
      camera.near=near;
      camera.updateProjectionMatrix();
    }
  },.5);
  return motion;
}
