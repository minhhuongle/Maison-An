import {useHotelShift} from './HotelSchedule';
import {placed} from './briefing';
import {useLayoutEffect,useMemo} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Vector3,type Object3D} from 'three';
import {useLandingLanguage} from '../../i18n/LandingLanguageContext';
import type {Journey} from './journey';

const lines={
 hospital:['Mình thấy dễ chịu hơn rồi.','I feel better now.'],
 desk:['Mình rà lại lịch bàn giao nhé.','Let’s review the handover.'],
 front:['Mình cần rà lại lịch đến.','I’ll check today’s arrivals.'],
 house:['Đã kiểm tra đồ vải tầng này.','Floor linen checked.'],
 engineering:['Mình kiểm tra lịch bảo trì.','I’ll check maintenance.'],
 food:['Bếp đang chuẩn bị thực đơn.','The kitchen is preparing the menu.'],
 safety:['Mình kiểm tra lối thoát hiểm.','I’ll check the exits.'],
 finance:['Đang đối soát sổ thu chi.','Reconciling the ledger.'],
 people:['Mình rà lại lịch trực nhé.','Let’s check the staff rota.'],
 sales:['Đang xem yêu cầu đặt đoàn.','Reviewing group enquiries.'],
 marketing:['Đang rà nội dung ưu đãi.','Reviewing our offers.'],
 admin:['Hồ sơ đã sẵn sàng.','The files are ready.'],
 chef:['Mẻ bánh sắp ra lò.','Pastries are nearly ready.'],
 opening:['Bắt đầu giao ban nhé.','Let’s start the briefing.'],
 occupancy:['Lễ tân đang rà công suất phòng.','Reception is reviewing occupancy.'],
 operations:['Buồng phòng đang kiểm tra phòng trống.','Housekeeping is checking vacant rooms.'],
 served:['Trà và bánh đã sẵn sàng.','Tea and pastries are served.'],
 bed:['Ở đây yên tĩnh quá.','It’s so peaceful here.'],
 pool:['Nước mát thật!','The water feels lovely!'],
 detention:['Mình cần bình tĩnh lại.','I need to stay calm.']
};
type Kind=keyof typeof lines;
const overlaps=(a:DOMRect,b:DOMRect)=>a.left<b.right+6&&a.right+6>b.left&&a.top<b.bottom+6&&a.bottom+6>b.top;
export function AmbientBarks({world}:{world:Journey}){
 const {briefing}=useHotelShift();
 const canvas=useThree(s=>s.gl.domElement);
 const en=useLandingLanguage().language==='en';
 const pool=useMemo(()=>Array.from({length:3},()=>({
   tag:document.createElement('span'),owner:undefined as Object3D|undefined,until:0
 })),[]);
 const v=useMemo(()=>new Vector3(),[]);
 const clock=useMemo(()=>({next:0,manual:false,seen:new WeakMap<Object3D,number>()}),[]);
 useLayoutEffect(()=>{
  const host=canvas.closest('.sim-viewport');if(!host)return;
  for(const {tag} of pool){tag.className='ambient-bark';tag.hidden=true;host.appendChild(tag)}
  const clear=()=>{
   for(const slot of pool){slot.owner=undefined;slot.tag.hidden=true}
   clock.next=0;clock.seen=new WeakMap();
   host.querySelectorAll('[data-dialogue-culled]').forEach(el=>el.removeAttribute('data-dialogue-culled'));
  };
  canvas.addEventListener('webglcontextlost',clear);
  return ()=>{clear();canvas.removeEventListener('webglcontextlost',clear);pool.forEach(s=>s.tag.remove())};
 },[canvas,clock,pool,briefing,world]);
 // Last pass after projection. All hotel dialogue shares this rect budget,
 // including the existing interactive and director-owned HTML elements.
 useFrame(({scene,camera,clock:frame})=>{
  const host=canvas.closest<HTMLElement>('.sim-viewport');if(!host)return;
  const now=frame.elapsedTime,s=world.get(),manual=s.meetingActivity==='prepare';
  const muted=world.dialogueMuted||world.boardVoiceMuted;
  const blocked=muted||!!s.surface||!!s.panel||world.festival.active||!!s.meetingInvite;
  const bounds=host.getBoundingClientRect();
  const avoid=Array.from(host.closest('.sim-stage')!.querySelectorAll('.oa-tag,.scene-picker,.sim-options,.site-rail,.ma-commands,.an-events[open] section'),e=>e.getBoundingClientRect());
  let budget=3;
  function accept(tag:HTMLElement){
    const b=tag.getBoundingClientRect();
    if(!budget||!b.width||!b.height||b.left<bounds.left||b.top<bounds.top||b.right>bounds.right||b.bottom>bounds.bottom||avoid.some(r=>overlaps(b,r)))return false;
    avoid.push(b);budget--;return true;
  }
  const captions=Array.from(host.querySelectorAll<HTMLElement>('.ma-talk,.an-speech,.oa-bubble,.ht-speech,.staff-greeting,.ma-head-line'));
  captions.sort((a,b)=>Number(a.dataset.priority??0)-Number(b.dataset.priority??0));
  for(const el of captions){
    el.toggleAttribute('data-dialogue-culled',muted||!accept(el));
  }
  const inRoom=briefing||manual;
  const t2=inRoom?scene.getObjectByName('floor/6'):undefined;
  const serving=t2?.visible?t2.getObjectByName('pastry-server'):undefined;
  const round=!!serving&&inRoom&&!!serving.parent?.visible;
  if(clock.manual!==round){
    clock.manual=round;clock.next=0;
    for(const slot of pool)slot.owner=undefined;
  }
  if(round&&!blocked&&!s.managementSpeaker){
    const t=Number(serving?.userData.elapsed??0);
    // Open once. Allow a quiet interval between subsequent department reports.
    const turn=t>=placed&&t<placed+2.6?'chef':t<3.25?'A02':t<6.5?'A31':t<placed?'A37':
      t%30>=18&&t%30<24?(t%30<21?'A37':'A31'):undefined;
    const owner=!turn?undefined:turn==='chef'?serving:manual&&turn==='A02'&&s.executiveSeated?scene.getObjectByName('tour-visitor'):
      t2?.getObjectByName('briefing/'+turn)??t2?.getObjectByName('delegate/'+turn);
    pool[0].owner=owner;
    pool[0].until=now+1;
  }else if(round)pool[0].owner=undefined;
  if(!round&&!blocked&&!world.paused&&now>=clock.next){
    clock.next=now+1.4;
    const free=pool.find(slot=>!slot.owner);
    const candidates:Object3D[]=[];
    if(free)scene.traverseVisible(o=>{
      if(!o.userData.ambient||o.userData.ambient==='meeting'||(clock.seen.get(o)??0)>now)return;
      v.setFromMatrixPosition(o.matrixWorld).project(camera);
      if(Math.abs(v.x)<.87&&Math.abs(v.y)<.85&&Math.abs(v.z)<1)candidates.push(o);
    });
    const officeShot=s.observation&&pool.every(slot=>!slot.owner)&&candidates.some(o=>o.userData.ambient==='desk');
    if(free&&candidates.length&&(officeShot||Math.random()<.22)){
      const actor=candidates[Math.floor(Math.random()*candidates.length)];
      free.owner=actor;free.until=now+3.1;clock.seen.set(actor,now+24);
    }
  }
  for(const slot of pool){
    const {owner,tag}=slot;
    if(!owner){tag.hidden=true;continue}
    let root:Object3D|null=owner;
    while(root&&root!==scene&&root.visible)root=root.parent;
    const u=owner.userData;
    const role=owner.name==='tour-visitor'?'A02':u.meetingRole;
    let kind:Kind=u.ambient;
    if(round)kind=role==='chef'?'served':role==='A31'?'occupancy':role==='A37'?'operations':'opening';
    else if(kind==='desk'){
      const team=String(u.staffId).split('-')[0];
      kind=team in lines?team as Kind:u.role==='A32'?'front':u.role==='A12'?'finance':'desk';
    }
    if(blocked||now>=slot.until||root!==scene||!lines[kind]||round&&!role||!round&&world.paused){
      tag.hidden=true;slot.owner=undefined;continue;
    }
    v.setFromMatrixPosition(owner.matrixWorld);v.y+=kind==='hospital'?1.06:1.93;v.project(camera);
    if(Math.abs(v.z)>=1){tag.hidden=true;continue}
    const text=lines[kind][en?1:0];
    if(tag.textContent!==text)tag.textContent=text;
    tag.dataset.bark=kind;tag.dataset.speaker=role??u.staffId??'';
    tag.style.left=(v.x+1)*50+'%';tag.style.top=(1-v.y)*50+'%';tag.hidden=false;
    if(!accept(tag))tag.hidden=true;
  }
 },3);
 return null;
}
