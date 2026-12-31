import {createContext,useLayoutEffect,useContext,useRef,useState,type ReactNode} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import type {Journey} from './journey';
import {morningBriefing} from './briefing';
import {hotelShift} from './hotelHours';

const Experience=createContext(false);
const Shift=createContext<ReturnType<typeof hotelShift>|'briefing'>('standby');
export function useHotelShift(){
  const shift=useContext(Shift),experience=useContext(Experience);
  return {experience,briefing:shift==='briefing',office:shift==='office'||shift==='briefing',rfOpen:shift!=='standby'};
}

// Sample the same clock as Studio, after city.step. Only publish shift boundaries.
export function HotelSchedule({world,tour,children}:{world:Journey;tour:boolean;children:ReactNode}){
  const readShift=():ReturnType<typeof hotelShift>|'briefing'=>tour&&morningBriefing(world.city.minute)?'briefing':hotelShift(world.city.minute);
  const [shift,setShift]=useState<ReturnType<typeof readShift>>(readShift);
  const current=useRef(shift);
  const scene=useThree(s=>s.scene);
  // Query on demand, not once per animation frame. Hidden floors never count.
  useLayoutEffect(()=>{
    const read=()=>{
      let active=0,seated=0;
      scene.getObjectByName('hotel-interiors')?.traverseVisible(o=>{
        if(o.userData.aureliaStaff){active++;if(o.userData.seated)seated++}
      });
      return {active,seated};
    };
    world.readAureliaRoster=read;
    return ()=>{if(world.readAureliaRoster===read)world.readAureliaRoster=undefined};
  },[scene,world]);
  useFrame(()=>{
    const next=readShift();
    if(next!==current.current){current.current=next;setShift(next);}
  },-.5);
  return <Experience.Provider value={tour}><Shift.Provider value={shift}>{children}</Shift.Provider></Experience.Provider>;
}
