import {useEffect,useRef,useState,useSyncExternalStore,type ComponentType} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Html} from '@react-three/drei';
import {ConciergeBell} from 'lucide-react';
import {Group,type Vector3} from 'three';
import type {Motion} from '../animation';
import {promenade} from '../gardenLayout';
import {restPoint,roomMotion} from './guestRoom';
import {Chibi} from '../Shapes';
import {roomById} from '../pa01';
import {storyBuilding as hotel,type Floor,type XY,level,physicalFloor} from '../building';
import type {Journey,View} from '../journey';
import {counter} from './store';
import {activityLabel,atCounter,guests,greeting,inLine,type Visit} from './arrivals';
import {speaking,useGuestSpeech} from './guestSpeech';
import {hh} from './ledger';
import './arrivals.css';

const desk=hotel.reception.approach,lift=hotel.lift.hall,tea=hotel.rooftop.tea.seat;
const gate:XY=[.36,11.29],runner:XY=[.36,5.9],lobby:XY=[.36,.9],landing:XY=[-6.55,-.8];
const standby:XY[]=[[-6.65,1.1],[-6.65,3.74]];
// Bend at the Christmas tree rather than placing the last person inside it.
const queue:XY[]=[1,2,3,4,5].map(i=>[desk[0]-Math.max(0,i-3)*.45,
 desk[1]+Math.min(i,3)*.9+Math.max(0,i-3)*Math.sqrt(.9**2-.45**2)]);
type Route={floor:Floor;path:XY[];face:number};
function route(v:Visit):Route{
 const r=roomById(v.room??'');
 if(r&&['hall','deliver','stay','outHall','clean','inspect'].includes(v.phase)){
  const entry:XY=[r.x,r.side*1.93],hall:XY=[r.x,0],liftExit:XY=[lift[0],0];
  const path:XY[]=v.phase==='hall'?[lift,liftExit,hall,r.approach]:
   v.phase==='deliver'?[r.approach,entry]:v.phase==='stay'?[entry]:
   v.phase==='outHall'?[entry,r.approach,hall,liftExit,lift]:
   v.phase==='clean'?[liftExit,hall,entry,[r.x+.21,r.side*2.1],[r.x-.26,r.side*2.1],entry]:
   [r.approach];
  return {floor:r.floor,path,face:r.side===1?0:Math.PI};
 }
 const line=queue[(v.position??1)-1]??queue[4];
 const bay:XY=[landing[0]-((v.bay??0)%4)*.86,landing[1]+.5+Math.floor((v.bay??0)/4)*.88];
 const outside:XY=[(v.walkSide??1)*5.5,promenade];
 switch(v.phase){
 case 'stroll':return {floor:1,path:[outside,[-outside[0],promenade]],face:0};
 case 'enter':return {floor:1,path:[...v.walkSide?[outside,[.36,promenade] as XY]:[],gate,runner,lobby,[-2,.9],[-4.1,.25],line],face:Math.PI};
 case 'overflow':return {floor:1,path:[[-2.6,(v.position??1)*.9]],face:Math.PI};
 case 'welcome':case 'farewell':return {floor:1,path:[[1.24,4.88]],face:-Math.PI/2};
 case 'line':case 'checkoutLine':return {floor:1,path:[line],face:Math.PI};
 case 'waitLift':return {floor:1,path:[desk,bay],face:Math.PI};
 case 'escort':return {floor:1,path:v.reason?[bay]:v.solo?[bay,lift]:[bay,bay,lift],face:Math.PI};
 case 'ride':return {floor:1,path:[lift],face:Math.PI};
 case 'down':return {floor:1,path:[lift,[-7.15,-.19],[-6.1,.24],line],face:Math.PI};
 case 'teaWalk':return {floor:1,path:[desk,landing,lift],face:Math.PI};
 case 'teaServe':return {floor:5,path:[[-8.6,-1.37],[-4.6,-1.32],[-.5,0],[3.42,0],tea],face:Math.PI};
 case 'teaSit':return {floor:5,path:[tea],face:Math.PI};
 case 'teaReturn':return {floor:5,path:[tea,[3.42,0],[-.5,0],[-4.6,-1.32],lift],face:-Math.PI/2};
 case 'exit':return {floor:1,path:[v.slot&&v.folio?lift:desk,[-3.1,-.72],[-.36,.46],[-.36,5.91],[-.36,11.33]],face:0};
 default:return {floor:1,path:[desk],face:Math.PI};
 }
}
function along(path:XY[],t:number){
 const i=Math.min(path.length-1,Math.floor(t)),[x,z]=path[i],next=path[i+1]??path[i];
 return {x:x+(next[0]-x)*(t-i),z:z+(next[1]-z)*(t-i),yaw:Math.atan2(next[0]-x,next[1]-z)};
}
type CartType=ComponentType<{house?:boolean}>;
function Bubble({v}:{v:Visit}){
 return <Html center position={[0,2.01,0]} pointerEvents="none" zIndexRange={[12,9]}>
  <span className="ma-head-line" data-speaker={v.actor} data-priority={v.phase==='welcome'||v.phase==='farewell'||v.actor==='Lễ tân'?0:1}>{v.line}</span>
 </Html>;
}
function Party({v,now,path,face,Cart,world,bellOnly=false,bubble=false}:{v:Visit;now:number;Cart:CartType;world:Journey;bellOnly?:boolean;bubble?:boolean}&Route){
 const group=useRef<Group>(null),porter=useRef<Group>(null),moving=useRef(false);
 const progress=useRef(0),started=useRef(-1);
 const bell=!!v.bell&&!bellOnly,house=['clean','inspect'].includes(v.phase);
 const seated=v.phase==='teaSit';
 const rest=(v.phase==='stay'||v.phase==='outHall')?restPoint(v):undefined;
 const pose=useRef<Motion|undefined>(undefined),standing=useRef(face);
 const talks=!bellOnly&&speaking(v,now);
 const travel=(v.phase==='ride'||v.phase==='down')&&roomById(v.room??'');
 useEffect(()=>()=>{
  if(travel&&world.visitCabin?.id===v.id)world.visitCabin=undefined;
 },[world,v.id,travel]);
 useFrame((_,dt)=>{
  if(!group.current)return;
  const duration=Math.max(1,v.due-v.since);
  if(started.current!==v.since){
   if(v.phase==='stay')standing.current=started.current<0?face:group.current.rotation.y;
   progress.current=(now-v.since)/duration;
   started.current=v.since;
  }
  const goal=Math.min(1,(now-v.since+1)/duration);
  if(!v.reason&&world.visitRate&&!counter.read().error){
   progress.current=Math.min(goal,Math.max((now-v.since)/duration,progress.current+dt*world.visitRate/(2*duration)));
  }
  // Board and leave with the original cabin doors open. Player controls always take priority.
  const down=v.phase==='down';
  const fraction=down?Math.max(0,progress.current*2-1):progress.current;
  const leaving=v.phase==='outHall';
  const minutes=fraction*duration;
  const walk=rest&&leaving?Math.max(0,(minutes-2)/(duration-2)):fraction;
  const t=walk*(path.length-1),pt=along(path,t);
  let rise=0;
  if(travel&&world.get().lift.phase==='idle'&&(!down||fraction===0)){
   const u=down?1-progress.current*2:progress.current;
   const edge=Math.min(u,1-u);
   const boarded=Math.min(1,Math.max(0,(edge-.05)/.17));
   const y=Math.min(1,Math.max(0,(u-.3)/.4));
   rise=(level(travel.floor).elevation-level(1).elevation)*y*y*(3-2*y);
   const pose=world.visitCabin??={id:v.id,y:0,open:0};
   pose.id=v.id;pose.y=level(1).elevation+rise;
   pose.open=Math.max(0,Math.min(1,edge/.05,(.29-edge)/.07));
   pt.z=lift[1]+(hotel.lift.z+.28-lift[1])*boarded;
   pt.yaw=u<.5?Math.PI:0;
  }else if(world.visitCabin?.id===v.id)world.visitCabin=undefined;
  let yaw=travel&&fraction===0||v.phase==='ride'||t<path.length-1?pt.yaw:face;
  pose.current=undefined;
  if(rest&&(!leaving||minutes<2)){
   const elapsed=leaving?2-minutes:v.rest?.preloaded?2:minutes;
   const approach=Math.min(1,elapsed),amount=Math.min(1,Math.max(0,elapsed-1));
   const [x,z]=rest.at;
   const edge=z-(rest.bed?Math.sign(z)*1.22:0);
   pt.x+=(x-pt.x)*approach;
   pt.z+=(edge-pt.z)*approach+(z-edge)*amount;
   yaw=leaving?standing.current+Math.PI:standing.current;
   if(amount>0){
    yaw=rest.yaw;
    rise=(rest.y-.048)*amount;
    pose.current={...roomMotion(rest.bed,amount,leaving),pillowLift:rest.support};
   }
  }
  const dist=Math.hypot(group.current.position.x-pt.x,group.current.position.z-pt.z);
  moving.current=dist>.0001&&!v.reason&&!!world.visitRate;
  const apron=pt.z>6?Math.min(1,(pt.z-6)/1.9):0;
  group.current.position.set(pt.x,rise+.048-apron*.135,pt.z);
  group.current.rotation.set(0,yaw,0);
  if(porter.current&&v.phase==='escort'&&v.bell){
   // Walk from the dispatch post before heading to the cabin with the guest.
   const k=Math.min(1,2*fraction),[x,z]=standby[v.bell-1],yaw=group.current.rotation.y;
   const dx=x-pt.x+(v.bell===2?Math.sin(k*Math.PI)*.86:0),dz=z-pt.z;
   porter.current.position.set((dx*Math.cos(yaw)-dz*Math.sin(yaw))*(1-k)-.38*k,0,
    (dx*Math.sin(yaw)+dz*Math.cos(yaw))*(1-k)-.78*k);
   porter.current.rotation.y=k<1?Math.atan2(-dx,-dz)-yaw:0;
  }
 },-1);
 return <group name={'visit/'+v.id+'/'+v.phase} ref={group}>
  {house?<group scale={.83}>
    <Chibi role="house" animation={()=>({state:moving.current?'WALK':v.phase==='clean'&&!v.reason?'CLEAN_ROOM':'TAKE_NOTES',speed:1})}/>
  </group>:<>
   {!bellOnly&&<group position={[bell&&v.phase!=='deliver'?.38:0,0,0]} scale={.84}>
    <Chibi role="guest" outfit={v.outfit??'casual'} shadow={!rest}
     animation={()=>pose.current??({state:seated?'DRINK':moving.current?'WALK':talks&&v.actor===v.name?'TALK':'IDLE',speed:1,seat:seated?'upright':undefined})}/>
    {bubble&&v.actor===v.name&&<Bubble v={v}/>}
   </group>}
   {(bell||bellOnly)&&<group ref={porter} position={bellOnly?[0,0,0]:[-.38,0,v.phase==='deliver'?-1.17:-.78]} scale={.8}>
    <Chibi role="bell" grip="cart" motion={()=>moving.current||v.phase==='escort'&&progress.current<.5&&!!world.visitRate}><Cart/></Chibi>
    {bubble&&v.actor==='Bellboy'&&<Bubble v={v}/>}
   </group>}
  </>}
 </group>;
}
function ReturnBell({v,now,world,Cart,floor}:{v:Visit;now:number;world:Journey;Cart:CartType;floor:Floor}){
 const room=roomById(v.room!);
 if(!room||!v.bell)return null;
 const returning=now<v.since+4;
 if(floor!==(returning?room.floor:1))return null;
 const path:XY[]=returning?[room.approach,[room.x,0],[lift[0],0],lift]:[lift,[-5.98,-.5],[-5.98,standby[v.bell-1][1]],standby[v.bell-1]];
 return <Party key={floor} bellOnly v={{...v,since:returning?v.since:v.since+4,due:returning?v.since+4:v.due}}
    {...{floor,path,now,world,Cart}} face={Math.PI/2}/>;
}
export function Dialogue({world,active,floor}:{world:Journey;active:boolean;floor:Floor|0}){
 useGuestSpeech(world,active,floor,v=>route(v).floor);
 // Camera zoom can put two selected speakers on top of each other. Read the three
 // projected rectangles together, then change visibility without moving the labels.
 const check=useRef(0);
 useFrame(({gl},dt)=>{
  if(!active||(check.current-=dt)>0)return;
  check.current=.12;
  const stage=gl.domElement.closest('.sim-stage');
  if(!stage)return;
  const labels=Array.from(stage.querySelectorAll<HTMLElement>('.ma-head-line'));
  const boxes=labels.map(el=>({el,rect:el.getBoundingClientRect(),rank:Number(el.dataset.priority)}));
  boxes.sort((a,b)=>a.rank-b.rank);
  const used:DOMRect[]=[];
  for(const {el,rect} of boxes){
   const overlaps=used.some(r=>rect.left<r.right+4&&rect.right>r.left-4&&rect.top<r.bottom+4&&rect.bottom>r.top-4);
   if(!overlaps)used.push(rect);
   const visibility=overlaps?'hidden':'';
   if(el.style.visibility!==visibility)el.style.visibility=visibility;
  }
 });
 return null;
}
function captions(list:Visit[],now:number,floor:Floor|0,camera:Vector3,watched?:string){
 const ranked=list.filter(v=>speaking(v,now)).map(v=>{
  const r=route(v);
  const point=along(r.path,Math.min(1,(now-v.since)/Math.max(1,v.due-v.since))*(r.path.length-1));
  const distance=(camera.x-point.x)**2+(camera.z-point.z)**2+(camera.y-level(r.floor).elevation)**2;
  const priority=v.phase==='welcome'||v.phase==='farewell'||atCounter(v)?0:v.id===watched?1:2;
  return {id:v.id,floor:r.floor,distance,priority};
 }).filter(v=>!floor||v.floor===floor);
 ranked.sort((a,b)=>a.priority-b.priority||a.distance-b.distance);
 return new Set(ranked.slice(0,3).map(v=>v.id));
}
export function VisitActors({floor,Cart,world}:{floor:Floor;Cart:CartType;world:Journey}){
 const {book}=useSyncExternalStore(counter.subscribe,counter.read);
 const camera=useThree(s=>s.camera);
 const d=book?.arrivals;
 if(!d||!book||!counter.gm)return null;
 const all=guests(d),speakers=all.filter(v=>v.actor==='Lễ tân'&&speaking(v,book.now));
 const speaker=speakers.find(atCounter)??speakers[0];
 const door=greeting(all,book.now),view=world.get().observation;
 const candidates=all.filter(v=>v.actor!=='Lễ tân'||v===speaker);
 if(door)candidates.push(door);
 const visible=captions(candidates,book.now,view?.floor===0?0:floor,camera.position,view?.visit);
 return <>
  {floor===1&&<>
    <group name="bell-greeter" position={[1.24,.028,4.88]} rotation={[0,door?.phase==='farewell'?-2.2:-1,0]} scale={.8}>
     <Chibi role="bell" bow={()=>!!door}/>
     {door&&visible.has(door.id)&&<Bubble v={door}/>}
    </group>
    {speaker&&visible.has(speaker.id)&&<group position={[hotel.reception.staff[0],-.18,hotel.reception.staff[1]]}><Bubble v={speaker}/></group>}
    {standby.map(([x,z],i)=>[...all,...(d.bells??[])].some(v=>v.bell===i+1)?null:
     <group key={i} name={'bell-standby/'+(i+1)} position={[x,.028,z]} rotation={[0,Math.PI/2,0]} scale={.8}>
      <Chibi role="bell" grip="cart"><Cart/></Chibi>
     </group>)}
  </>}
  {d.bells?.map(v=><ReturnBell key={v.id} v={v} now={book.now} {...{world,Cart,floor}}/>)}
  {[...all,d.cleaning].map(v=>{
   if(!v)return null;
   const r=route(v);
   if(r.floor!==floor)return null;
   const room=roomById(v.room??'');
   return <group key={v.id}>
    <Party {...r} v={v} now={book.now} Cart={Cart} world={world} bubble={visible.has(v.id)}/>
    {room&&v.phase==='clean'&&<group position={[room.x-1,0,0]} rotation={[0,Math.PI/2,0]} scale={.75}><Cart house/></group>}
    {room&&v.phase==='stay'&&<group name={'occupied/'+room.roomId} position={[room.x,.81,room.side*4.97]}>
     <pointLight color="#ffbe73" distance={4.6} intensity={2.8} decay={1.5}/>
    </group>}
    {(v.phase==='teaServe'||v.phase==='teaSit'&&speaking(v,book.now))&&<group position={[4.53,0,-.98]} rotation={[0,-1.25,0]} scale={.83}>
     <Chibi role="attendant" animation={()=>({state:'SERVE_GUEST'})}/>
     {visible.has(v.id)&&<Bubble v={v}/>}
    </group>}
   </group>;
  })}
 </>;
}
export function ArrivalActivity({world,view}:{world:Journey;view?:View}){
 const {book}=useSyncExternalStore(counter.subscribe,counter.read);
 const [opened,set]=useState(false);
 const d=book?.arrivals;
 const visitors=guests(d);
 const watched=[...visitors,d?.cleaning].find(v=>v&&v.id===view?.visit);
 function follow(v:Visit){
  const {floor,path}=route(v);
  const rest=v.phase==='stay'&&restPoint(v);
  if(rest)path[0]=rest.at;
  const {x,z}=along(path,Math.min(1,((book?.now??v.since)-v.since+.5)/Math.max(1,v.due-v.since))*(path.length-1));
  if(world.observe({floor,visit:v.id,station:{floor,x,z,label:v.name}})&&view?.visit!==v.id)set(false);
 }
 useEffect(()=>{
  if(!view?.visit)return;
  if(watched)follow(watched);
  else world.observe({floor:view.floor});
 },[book?.now,view?.visit,watched?.phase]);
 if(!d||!book)return null;
 const active=watched??d.current??d.cleaning;
 const offer=visitors.find(v=>v.phase==='offer'&&!v.reason);
 const confirm=offer&&<button type="button" data-confirm-visit onClick={()=>counter.confirmVisit(offer.id)}>Xác nhận</button>;
 return <section className="ma-arrivals" aria-label="Khách tại khách sạn">
  <button type="button" className="ma-arrival-toggle" data-arrivals aria-expanded={opened} onClick={()=>set(!opened)}>
   <ConciergeBell size={15}/>{active?active.name+' · '+(active.room||active.slot||'Sảnh'):'Khách đến'}
  </button>
  {opened&&<article className="ma-visit-list">
   <header><strong>Đón tiếp & lưu trú</strong><button aria-label="Đóng danh sách khách" onClick={()=>set(false)}>×</button></header>
   <small>{book.folios.filter(f=>f.state==='in').length} phòng đang ở · {visitors.filter(inLine).length} chờ nhận · {d.turnovers.length+(d.cleaning?1:0)} cần dọn</small>
   {[...visitors,d.cleaning].map(v=>v&&<div key={v.id} data-visit={v.phase}>
    <b>{activityLabel(v)}</b>{v.phase==='stay'&&<span> · Đang sử dụng</span>}{inLine(v)&&<span> · Chờ số {v.position}</span>}<p>{v.actor} · {v.line}</p>
    <button data-follow-visit onClick={()=>follow(v)}>Theo dõi · {route(v).floor===5?'Sân thượng':'Tầng '+physicalFloor[route(v).floor]}</button>
    {v===offer&&confirm}
   </div>)}
   {!active&&<p>Đang đón lượt khách tiếp theo.</p>}
   <details><summary>Nhật ký phục vụ</summary>
    {d.journal.slice().reverse().map((e,i)=><p key={i}><b>{hh(e.at)} · {e.name}</b><br/>{e.actor} · {e.line}</p>)}
   </details>
  </article>}
  {!opened&&offer&&(!watched||watched===offer)?
   <output data-following={watched?.phase} data-offer>
    <b>{offer.name} · {offer.people} khách · {offer.room?'Phòng '+offer.room:'Trà '+offer.slot}</b>
    <p>{offer.line}</p>{confirm} · Tự xác nhận lúc {hh(offer.due)}
   </output>:
   watched&&!opened&&<output data-following={watched.phase}>{watched.actor} · {watched.line}</output>}
 </section>;
}
