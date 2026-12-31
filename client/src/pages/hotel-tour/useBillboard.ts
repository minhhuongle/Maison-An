import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {CanvasTexture,LinearFilter,MeshBasicMaterial,SRGBColorSpace,VideoTexture} from 'three';
import {paintBillboard} from './billboardArt';
import type {Journey} from './journey';

function surface(){
 const canvas=document.createElement('canvas');
 canvas.width=960;canvas.height=540;
 return canvas.getContext('2d',{alpha:false})!;
}

// One decoder, one shared material for the two faces of every existing sign.
function createPlayer(material:MeshBasicMaterial,host:HTMLCanvasElement){
 const frame=surface(),scratch=surface();
 const fallback=new CanvasTexture(frame.canvas);
 fallback.colorSpace=SRGBColorSpace;
 fallback.generateMipmaps=false;fallback.minFilter=LinearFilter;
 let media:HTMLVideoElement|undefined,texture:VideoTexture|undefined;
 let epoch=performance.now(),lastFrame=-1,closed=false;
 let stallTimer:number|undefined;
 const draw=(now:number)=>{
  const tick=Math.floor((now-epoch)*.015);
  if(lastFrame===tick)return;
  lastFrame=tick;
  paintBillboard(frame,scratch,tick/15);
  fallback.needsUpdate=true;
 };
 function select(map:CanvasTexture|VideoTexture){
  if(material.map===map)return;
  material.map=map;
  material.needsUpdate=true;
  host.dataset.billboard=map===fallback?'canvas':'video';
 }
 function buffering(){
  if(closed)return;
  if(media&&material.map===texture)epoch=performance.now()-media.currentTime*1000;
  select(fallback);
  draw(performance.now());
 }
 // Chromium can briefly emit waiting while seeking back to frame zero.
 // Keep the last video frame through a loop; switch only on a real stall.
 function waiting(){
  if(stallTimer===undefined&&texture&&material.map===texture){
   stallTimer=window.setTimeout(()=>{stallTimer=undefined;buffering()},300);
  }
 }
 function playing(){
  clearTimeout(stallTimer);stallTimer=undefined;
  if(closed||!media||media.readyState<2)return;
  if(!texture){
   texture=new VideoTexture(media);
   texture.colorSpace=SRGBColorSpace;
  }
  select(texture);
 }
 function releaseVideo(){
  clearTimeout(stallTimer);stallTimer=undefined;
  const video=media;
  if(!video)return;
  media=undefined;
  video.onplaying=video.onwaiting=video.onerror=video.onpause=null;
  video.pause();
  texture?.dispose();texture=undefined;
  video.removeAttribute('src');video.load();
 }
 function failed(){
  if(closed)return;
  buffering();
  releaseVideo();
 }
 buffering();
 if(!/Headless/i.test(navigator.userAgent)){
  const video=document.createElement('video');
  if(video.canPlayType('video/mp4; codecs="avc1.64001f"')){
   media=video;
   video.muted=true;video.loop=true;video.playsInline=true;video.crossOrigin='anonymous';
   video.onplaying=playing;video.onwaiting=waiting;video.onpause=buffering;video.onerror=failed;
   video.src=import.meta.env.BASE_URL+'videos/billboard_aurelia.mp4';
   try{video.play().catch(failed)}catch{failed()}
  }
 }
 return {
  update(rewind:boolean){
   const now=performance.now();
   if(rewind){
    epoch=now;lastFrame=-1;
    if(media)media.currentTime=0;
   }
   if(material.map===fallback)draw(now);
  },
  dispose(){
   closed=true;
   releaseVideo();
   material.map=null;
   fallback.dispose();
   frame.canvas.width=scratch.canvas.width=0;
   delete host.dataset.billboard;
  }
 };
}

export function useBillboard(world:Journey){
 const host=useThree(state=>state.gl.domElement);
 const screen=useMemo(()=>new MeshBasicMaterial({toneMapped:false,fog:false,color:0xf5f5f5}),[]);
 const player=useRef<ReturnType<typeof createPlayer>|null>(null);
 const last=useRef({minute:world.venueMinute,seconds:world.seconds});
 useLayoutEffect(()=>{
  function stop(){
   player.current?.dispose();player.current=null;
   screen.dispose();
  }
  function start(){
   if(!player.current)player.current=createPlayer(screen,host);
  }
  start();
  host.addEventListener('webglcontextlost',stop);
  host.addEventListener('webglcontextrestored',start);
  return ()=>{
   host.removeEventListener('webglcontextlost',stop);
   host.removeEventListener('webglcontextrestored',start);
   stop();
  };
 },[host,screen]);
 useFrame(()=>{
  const prev=last.current;
  const minute=world.venueMinute;
  player.current?.update(minute<prev.minute||world.seconds<prev.seconds);
  prev.minute=minute;prev.seconds=world.seconds;
 });
 return screen;
}
