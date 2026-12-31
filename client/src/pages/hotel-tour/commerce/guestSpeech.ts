import {useEffect,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {counter} from './store';
import {atCounter,guests,greeting,type Visit} from './arrivals';
import {guestNarration,guestVoice} from './guestNarration';
import type {Journey} from '../journey';
import type {Floor} from '../building';

export function useUnlockVoice(){
 useEffect(()=>{
  const synth=window.speechSynthesis;
  if(!synth||!window.SpeechSynthesisUtterance)return;
  const activate=()=>{
   if(synth.speaking||synth.pending)return;
   try{
    synth.resume();
    const warm=new SpeechSynthesisUtterance(' ');
    warm.volume=0;warm.lang=guestVoice(synth.getVoices())?.lang??'vi-VN';
    warm.onstart=warm.onend=warm.onerror=()=>{};
    synth.speak(warm);
   }catch{/* Text remains available without audio. */}
  };
  window.addEventListener('click',activate,{once:true,capture:true});
  return ()=>window.removeEventListener('click',activate,true);
 },[]);
}
export const speaking=(v:Visit,now:number)=>!v.reason&&!!v.line&&now-v.since<4&&
 !(v.phase==='stay'&&v.actor==='Lễ tân')&&!['line','checkoutLine','overflow','clean','inspect'].includes(v.phase);
export function useGuestSpeech(world:Journey,active:boolean,floor:Floor|0,locate:(v:Visit)=>Floor){
 const voice=useRef<SpeechSynthesisUtterance|null>(null);
 const spoken=useRef(new Map<string,number>());
 const gap=useRef(0),elapsed=useRef(0);
 function stop(){
  if(voice.current){voice.current=null;window.speechSynthesis?.cancel();}
  elapsed.current=0;gap.current=.32;
 }
 useEffect(()=>{
  const hide=()=>{if(document.hidden)stop();};
  if(!active)stop();
  document.addEventListener('visibilitychange',hide);
  return ()=>{document.removeEventListener('visibilitychange',hide);stop();};
 },[active]);
 useFrame((_,dt)=>{
  const b=counter.read().book,synth=window.speechSynthesis,state=world.get();
  if(!active||!b||!counter.gm||world.visitMuted||world.dialogueMuted||world.boardVoiceMuted||state.surface||state.panel||world.paused||document.hidden){
   if(voice.current)stop();
   return;
  }
  // Only consume the current line. No accrued voice queue after a seek.
  if(voice.current){
   elapsed.current+=dt;
   if(elapsed.current>10)stop();
   return;
  }
  if((gap.current-=dt)>0||synth?.speaking||synth?.pending)return;
  const visitors=guests(b.arrivals);
  const door=greeting(visitors,b.now);
  const list=door?[door,...visitors]:visitors;
  for(const id of spoken.current.keys())if(!list.some(g=>g.id===id))spoken.current.delete(id);
  const eligible=(v:Visit)=>speaking(v,b.now)&&(floor===0||floor===locate(v))&&spoken.current.get(v.id)!==v.since;
  const v=door&&eligible(door)?door:list.find(x=>atCounter(x)&&eligible(x))??list.find(x=>x.id===state.observation?.visit&&eligible(x))??list.find(eligible);
  if(!v)return;
  if(!synth||!window.SpeechSynthesisUtterance)return;
  try{
   const selected=guestVoice(synth.getVoices());
   // Some browsers populate the voice list asynchronously after the first click.
   if(!selected){gap.current=.32;return;}
   spoken.current.set(v.id,v.since);
   const text=guestNarration(v,selected);
   if(!text)return;
   const line=new SpeechSynthesisUtterance(text);
   line.voice=selected;line.lang=selected.lang.replace('_','-');line.rate=.99;
   line.pitch=v.actor==='Lễ tân'?1.09:v.actor==='Bellboy'?.91:1.01;
   line.onstart=()=>{elapsed.current=0;};
   line.onend=line.onerror=()=>{if(voice.current===line){voice.current=null;gap.current=.32;}};
   synth.cancel();voice.current=line;synth.speak(line);
  }catch{stop();}
 });
}
