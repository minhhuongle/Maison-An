import {useEffect,useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import {Html} from '@react-three/drei';
import {Vector3,type Group} from 'three';
import {SetPieces} from './SetPieces';
import {hallNames} from './estate';
import {Label} from './BuildingInterior';
import {Chibi} from './Shapes';
import type {Journey} from './journey';
import {EventVisitor} from './WeddingLane';
import {Ceremony,Invited,halls} from './Banquet';
const lines=['Tại sao anh lại giấu em chuyện này?','Em cũng đã hứa sẽ nói thật mà!','Mình hủy lễ cưới đi!','Tôi sẽ thanh toán khoản đền bù.'];
function Dispute(){
 const group=useRef<Group>(null),near=useRef(false),point=useRef(new Vector3());
 const spoken=useRef<SpeechSynthesisUtterance[]>([]);
 const audio=useRef<AudioContext|null>(null);
 function speak(){
  if(spoken.current.length)return;
  if(window.AudioContext){
   const a=audio.current??=new AudioContext();
   const osc=a.createOscillator(),gain=a.createGain();
   osc.frequency.setValueAtTime(420,a.currentTime);osc.frequency.exponentialRampToValueAtTime(170,a.currentTime+.12);
   gain.gain.setValueAtTime(.035,a.currentTime);gain.gain.exponentialRampToValueAtTime(.001,a.currentTime+.14);
   osc.connect(gain).connect(a.destination);osc.start();osc.stop(a.currentTime+.15);
  }
  if(!window.speechSynthesis)return;
  const vi=speechSynthesis.getVoices().find(v=>v.lang.startsWith('vi'));
  spoken.current=lines.map((line,i)=>{
    const u=new SpeechSynthesisUtterance(vi?line:['Why did you hide this?','You promised to tell the truth!','The wedding is off!','I will pay the penalty.'][i]);
    u.lang=vi?'vi-VN':'en-US';if(vi)u.voice=vi;u.pitch=i%2?.86:1.16;u.rate=1.08;return u;
  });
  const next=()=>{const u=spoken.current.shift();if(u){u.onend=next;speechSynthesis.speak(u);}};
  next();
 }
 useEffect(()=>()=>{spoken.current=[];void audio.current?.close();},[]);
 useFrame(({camera,clock})=>{
  const g=group.current;if(!g)return;
  const close=camera.position.distanceTo(g.getWorldPosition(point.current))<6;
  if(close&&!near.current&&navigator.userActivation?.hasBeenActive)speak();
  near.current=close;
  g.children.forEach((c,i)=>{c.rotation.z=Math.sin(clock.elapsedTime*7+i)*.12;});
 });
 return <group ref={group} position={[0,0,-8.89]} onClick={e=>{e.stopPropagation();speak();}}>
  {lines.map((line,i)=><group key={line} position={[i%2?.54:-.54,0,i<2?-.75:.75]} rotation={[0,i%2?-1.57:1.57,0]} scale={.75}>
   <Chibi role="guest" ceremony={i%2?"groom":"bride"} styleId={i+1} outfit="formal" animation={()=>({state:'TALK',speed:1})}/>
   <mesh position={[.31,.9,.45]} rotation={[-.35,0,0]}><boxGeometry args={[.13,.12,.77]}/><meshStandardMaterial color="#e6ae8d"/></mesh>
  </group>)}
  <Html center position={[0,2.65,0]} zIndexRange={[12,6]}>
   <div className="an-dispute">
    {lines.map(line=><button type="button" key={line} className="an-speech" onClick={speak}>{line}</button>)}
   </div>
  </Html>
 </group>
}
export function WeddingCenter({world}:{world:Journey}){
 const [phase,setPhase]=useState('');
 useFrame(()=>{const status=world.estate?.weddings.find(w=>w.status==='Tranh cãi'||w.status==='Khai tiệc')?.status??'';
  if(status!==phase)setPhase(status);});
 return <group name="wedding-centre">
  <group position={[12.93,0,2]} rotation={[0,-Math.PI/2,0]} onClick={e=>{
    if(e.delta<6){e.stopPropagation();if(world.get().observation)world.observe({floor:1,labels:true});else world.weddingPassage();}
  }}>
   <mesh position={[0,1.25,0]}><boxGeometry args={[1.98,2.5,.16]}/><meshStandardMaterial color="#834931"/></mesh>
   <Label text="CỔNG TIỆC · T1" at={[0,1.8,.1]} width={1.76} height={.34}/>
  </group>
  <EventVisitor world={world} upstairs/>
  <SetPieces name="banquets-40"  build={halls}/>
  {phase&&<Invited/>}
  {hallNames.map((name,i)=><group key={name}>
   <Label text={name.toUpperCase()} at={[(i?1:-1)*5.78,2.72,-7.59]} rotation={[0,Math.PI,0]} width={2.68} height={.31}/>
   {phase==='Khai tiệc'&&<Ceremony world={world} side={i?1:-1}/>}
  </group>)}
  {phase==='Tranh cãi'&&<Dispute/>}
 </group>
}
