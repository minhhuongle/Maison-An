import {useEffect,useId,useRef,useState} from 'react';
import {useLandingLanguage} from '../../i18n/LandingLanguageContext';
import {ChevronUp} from 'lucide-react';

export function SpeedDrop({rate,select}:{rate:number;select:(n:number)=>void}){
 const en=useLandingLanguage().language==='en';
 const [open,toggle]=useState(false);
 const root=useRef<HTMLDivElement>(null),id=useId();
 function close(){
  toggle(false);
  root.current?.querySelector('button')?.focus({preventScroll:true});
 }
 useEffect(()=>{
  if(!open)return;
  const outside=(e:Event)=>{if(!root.current?.contains(e.target as Node))toggle(false)};
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();close()}};
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('focusin',outside,true);
  document.addEventListener('keydown',escape,true);
  root.current?.querySelector<HTMLButtonElement>('[aria-selected=true]')?.focus({preventScroll:true});
  return ()=>{
   document.removeEventListener('pointerdown',outside,true);
   document.removeEventListener('focusin',outside,true);
   document.removeEventListener('keydown',escape,true);
  };
 },[open]);
 return <div ref={root} className="an-rate" onKeyDown={e=>{
  e.stopPropagation();
  if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
  e.preventDefault();
  if(!open){toggle(true);return;}
  const options=Array.from(root.current!.querySelectorAll<HTMLButtonElement>('[role=option]'));
  const i=options.indexOf(document.activeElement as HTMLButtonElement);
  options[e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowUp'?2:1))%3].focus();
 }}>
  <button type="button" aria-label={(en?'Speed ':'Tốc độ ')+rate+'x'} aria-expanded={open} aria-haspopup="listbox" aria-controls={open?id:undefined} onClick={()=>toggle(!open)}>{rate}x <ChevronUp size={13}/></button>
  {open&&<div id={id} role="listbox" aria-label={en?'Simulation speed':'Tốc độ sa bàn'}>
   {[1,2,3].map(n=><button key={n} type="button" role="option" aria-selected={n===rate}
    onClick={()=>{select(n);close()}}>{n}x</button>)}
  </div>}
 </div>;
}
