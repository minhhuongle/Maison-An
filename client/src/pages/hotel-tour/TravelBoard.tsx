import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {CanvasTexture,SRGBColorSpace} from 'three';
import {minuteText,timetable} from './timetable';
import type {Station} from './timetable';
export function TravelBoard({hub,time}:{section?:boolean;hub:Station;time:{current:number}}){
 const [map,g]=useMemo(()=>{
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=512;
  const tex=new CanvasTexture(canvas);tex.colorSpace=SRGBColorSpace;
  return [tex,canvas.getContext('2d')!] as const;
 },[]);
 const last=useRef(-1);
 useEffect(()=>()=>map.dispose(),[map]);
 useFrame(({gl})=>{
  const t=Math.floor(time.current);
  if(last.current===t)return;
  last.current=t;
  const {rows}=timetable(hub,t);
  const rail=hub==='rail',air=hub==='airport',water=hub==='marina';
  g.fillStyle='#0e2033';g.fillRect(0,0,1536,512);
  g.fillStyle='#e4bc78';g.fillRect(0,0,1536,83);
  g.font='bold 45px Arial';g.fillStyle='#102238';
  g.fillText(rail?'GIỜ TÀU   /   RAIL':air?'CHUYẾN BAY   /   FLIGHTS':water?'LỊCH TÀU   /   CRUISES':'LỊCH XE   /   COACHES',32,58);
  g.fillText(minuteText(t),1354,58);
  g.font='bold 35px Georgia';
  g.fillText('AURELIA GRAND SAIGON',735,56,535);
  const row=(cells:string[],y:number,header=false)=>{
   const stops=[30,410,794,937,1078,1534];
   cells.forEach((label,j)=>{
    g.fillStyle=header?'#f5ce8a':j===4?'#95ebc5':'#fcf7ed';
    g.font=header?'bold 32px Arial':'bold 38px Arial';
    g.fillText(label,stops[j],y,stops[j+1]-stops[j]-18);
   });
  };
  row([rail?'TUYẾN TÀU':air?'HÃNG BAY':water?'HÃNG TÀU':'NHÀ XE',rail||air||water?'MÃ CHUYẾN':'TUYẾN · BIỂN SỐ','ĐẾN','ĐI','TRẠNG THÁI'],141,true);
  rows.forEach((r,i)=>{
   if(i%2===0){g.fillStyle='#1e384c';g.fillRect(0,166+85*i,1536,84)}
   row([r.operator,r.code,r.arrive,r.depart,r.status],220+85*i);
  });
  gl.domElement.dataset[hub+'Schedule']=minuteText(t)+' '+rows[0].code+' '+rows[0].status;
  map.needsUpdate=true;
 });
 const fids=hub==='airport';
 return <group position={fids?[0,12.14,-11.89]:hub==='rail'?[-3.8,7.45,-13.2]:hub==='coach'?[1.4,7.14,-13]:[.7,7,-13]} scale={fids?.439:.38}>
  <mesh><boxGeometry args={[24.4,8.42,.23]}/><meshStandardMaterial color="#c29857"/></mesh>
  <mesh position-z={.13}><planeGeometry args={[24,8]}/><meshBasicMaterial map={map} toneMapped={false}/></mesh>

 </group>
}
