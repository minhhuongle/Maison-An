import {resolveView} from './resolveView';
export {resolveView} from './resolveView';
import {MOUSE} from 'three';
import {SITE_SCALE} from './building';
import {Joinery} from './Joinery';
import {FinishPlane} from './Finishes';
import {foot,staff,travel,newGait} from './staffGait';
import {PeopleLayer} from './Shapes';
import {useContext,useMemo,useRef,useLayoutEffect} from 'react';
import {Html} from '@react-three/drei';
import {OrbitControls} from 'three-stdlib';
import type {PerspectiveCamera} from 'three';
import {useFrame,useThree} from '@react-three/fiber';
import {InstancedMesh,Color,Object3D,Vector3} from 'three';
import type {Journey,View} from './journey';
import {level,type Floor} from './building';
import {offices,lunchPosition} from './pa01';

import {departmentHeads} from './briefing';
import {hotelShift} from './hotelHours';
import {useHotelShift} from './HotelSchedule';
import {newWork,cabinLeg,employee,officeHours,place,workforce,type Worker,type Workflow,type Job} from './management/simulation/officeWork';
import {person} from './management/simulation/staffDirectory';
import {posts} from './management/simulation/servicePosts';


const wood='#985935',brass='#dbac5b',navy='#192c40',ink='#292226',paper='#fff1cf',green='#428b7d';
type Cube=(x:number,y:number,z:number,w:number,h:number,d:number,color:string,id?:string,pitch?:number,yaw?:number,round?:boolean,key?:string)=>void;
function furniture(box:Cube,o:typeof offices[number]){
  if(o.index===0)return;
  const {x,z,w,d,side}=o;

  box(x,.04,z,1.3,.018,d-.2,'#a06f57');
  for(const [u,v,width,depth] of o.benches){
    box(u,.23,v,width,.46,depth,green);
    box(u,.71,v-side*.24,width,.54,.09,navy);
    box(u,1.015,v-side*.24,width,.05,.1,brass);
  }
  for(const k of [-1,1]){
    const a=x+k*(w/2-.48),b=z-side*(d/2-.51);
    const nearDoor=2*z-b;
    box(a,.29,nearDoor,.43,.56,.43,wood);box(a,.87,nearDoor,.62,.67,.6,green);
    box(a,1.34,nearDoor,.41,.45,.36,'#64946a');
  }
}
// One batch for scenery and a second for all moving parts on a floor.
function Blocks({world,capacity,draw,animated=false,floor,revision,anchors}:{anchors?:Map<string,Object3D>;revision?:number;world:Journey;capacity:number;draw:(box:Cube,t:number,dt:number)=>void;animated?:boolean;floor:Floor}){
  const showPeople=useContext(PeopleLayer);
  const cubes=useRef<InstancedMesh>(null),rounds=useRef<InstancedMesh>(null),dirty=useRef(true);
  const ids=useRef<Array<Array<string|undefined>>>([[],[]]);
  const color=useMemo(()=>new Color(),[]),obj=useMemo(()=>new Object3D(),[]);
  const stamp=useRef(revision);
  const elapsed=useRef(0);
  useFrame((_,dt)=>{
    if(!cubes.current||(!animated&&stamp.current===revision&&!dirty.current))return;
    // Batch all staff poses on each floor. Keep the camera on its own render clock.
    if(animated){
      elapsed.current+=dt;
      const fps=(navigator.hardwareConcurrency||4)<=4 ? 24 : 40;
      if(!dirty.current && stamp.current===revision && elapsed.current<1/fps)return;
      dt=Math.min(elapsed.current,.1);
      elapsed.current=0;
    }
    stamp.current=revision;
    dirty.current=false;
    const count=[0,0], batches=[cubes.current,rounds.current];
    anchors?.forEach(anchor=>{anchor.visible=false});
    draw((x,y,z,w,h,d,c,id,pitch=0,yaw=0,round=false,key)=>{
      const i=round?1:0,mesh=batches[i],n=count[i];
      if(!mesh||n>=capacity)return;
      obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(pitch,yaw,0,'YXZ');obj.updateMatrix();
      mesh.setMatrixAt(n,obj.matrix);mesh.setColorAt(n,color.set(c));ids.current[i][n]=key&&id?id+'/'+key:id;
      // Publish only heads that actually made it into this instance buffer.
      const anchor=key==='head'&&id&&anchors?.get(id);
      if(anchor){
        anchor.position.set(x,0,z);
        anchor.visible=showPeople;
        anchor.userData.headIndex=n;
      }
      count[i]++;
    },world.staffSeconds,world.paused?0:dt);
    batches.forEach((mesh,i)=>{
      if(!mesh)return;
      ids.current[i].length=count[i];
      mesh.userData.ids=ids.current[i];mesh.count=count[i];mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.boundingSphere=null;
    });
  });
  return <>{[cubes,rounds].slice(0,animated?2:1).map((ref,i)=><instancedMesh key={i} name={(animated?'team/':'fixed/')+floor+'/'+i} visible={!animated||showPeople} ref={ref} args={[undefined,undefined,capacity]} frustumCulled={false}
    onClick={world.get().management?event=>{
      if(event.delta>5)return;
      const id=ids.current[i][event.instanceId??-1]?.split('/')[0];
      if(!world.get().observation&&(!id||id==='GM'||!employee(id)||Math.hypot(world.actor.at[0]-(event.point.x/SITE_SCALE),world.actor.at[1]-(event.point.z/SITE_SCALE))>5.8))return;
      event.stopPropagation();
      if(id==='GM')world.observe(world.localView());
      else if(id||!world.get().observation)world.observe({floor,person:id,labels:world.get().observation?.labels});
    }:undefined}>
    {i?<sphereGeometry args={[.5,9,6]}/>:<boxGeometry/>}<meshStandardMaterial roughness={.82}/>
  </instancedMesh>)}</>;
}
function poseAt(x:number,z:number) {
  return {x,z,slide:0,time:-100,yaw:NaN,sit:NaN,gait:newGait(Math.abs(x*.19+z*.31))};
}
const actors=new WeakMap<Journey,Map<string,ReturnType<typeof poseAt>>>();
// Fixed-length upper arm and forearm in local rig space. The elbow pole
// projects downwards onto the plane normal to the shoulder/wrist segment.
function reach(part:Part,sign:number,sy:number,wrist:[number,number,number],coat:string,skin:string){
  const sx=.315*sign,[wx,wy,wz]=wrist;
  const dx=wx-sx,dy=wy-sy,len=Math.hypot(dx,dy,wz);
  const a=.288,b=.279,u=(len*len+a*a-b*b)/(2*len);
  const v=Math.sqrt(Math.max(0,a*a-u*u)),h=Math.hypot(dx,wz)||1;
  const ex=sx+dx*(u+v*dy/h)/len,ey=sy+(dy*u-h*v)/len,ez=wz*(u+v*dy/h)/len;
  function bone(x:number,y:number,z:number,p:number,q:number,r:number,diam:number){
    const xz=Math.hypot(p-x,r-z);
    part((x+p)/2,(y+q)/2,(z+r)/2,diam,Math.hypot(p-x,q-y,r-z)+.07,diam,coat,
      Math.atan2(xz,q-y),true,Math.atan2(p-x,r-z));
  }
  bone(sx,sy,0,ex,ey,ez,.168);bone(ex,ey,ez,wx,wy,wz,.14);
  part(wx,wy,wz,.145,.112,.164,skin,0,true,0,sign<0?'hand-L':'hand-R');
}
type Part=(u:number,y:number,v:number,w:number,h:number,d:number,c:string,pitch?:number,round?:boolean,turn?:number,key?:string)=>void;
type Acting={yaw:number;slot:number;talk:boolean;listen:boolean;holding?:string;note:boolean};
// Local joint centres projected onto the same floor as the workstations.
function drawWorker(box:Cube,id:string,x:number,z:number,side:number,coat:string,time:number,seated:boolean,active:boolean,
  pose:ReturnType<typeof poseAt>,dt:number,prop?:'cart'|'tea',acting?:Acting) {
  const cart=prop==='cart',tray=prop==='tea';
  const size=.84, g=pose.gait;
  const dx=x-g.x,dz=z-g.z;
  const moving=Number.isFinite(dx)&&Math.hypot(dx,dz)>.00001;
  const target=moving?Math.atan2(dx,dz):acting?acting.yaw:prop&&Number.isFinite(pose.yaw)?pose.yaw:side>0?0:Math.PI;
  const diff=target-pose.yaw;
  pose.yaw=Number.isFinite(diff)?pose.yaw+Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*12):target;
  const goal=seated&&!moving?1:0;
  pose.sit=Number.isNaN(pose.sit)?goal:pose.sit+Math.max(-dt*5,Math.min(dt*5,goal-pose.sit));
  if(dt||!Number.isFinite(g.x))travel(g,x,z,pose.yaw,size,dt,pose.sit>.3);
  const sn=Math.sin(pose.yaw),cs=Math.cos(pose.yaw),sit=pose.sit;
  const part=(u:number,y:number,v:number,w:number,h:number,d:number,c:string,pitch=0,round=true,turn=0,key?:string)=>{
    u+=g.shift;
    box(x+size*(u*cs+v*sn),y*size,z+size*(v*cs-u*sn),w*size,h*size,d*size,c,id,pitch,pose.yaw+turn,round,key);
  };
  // Chair top is .523 in floor coordinates. Match the underside of the pelvis.
  const seatedHip=(.469+.108/2)/size+.29/2-.05;
  const hip=g.hip+(seatedHip-g.hip)*sit,skin='#e6ae84';
  const cycle=time%7.7,mouseX=cycle>=4.4&&cycle<6.7?.029*Math.sin((cycle-4.4)*5):0;
  const variant=acting?.slot??0;
  const hair=['#362327','#452b23','#1d1b1c','#563224','#292022'][variant];
  const nod=acting?.listen?.023*Math.sin(time*6):active?.012*Math.cos(time*2):0;
  const blink=time%4.9>4.76;
  part(0,hip+.05,0,.58,.29,.39,navy,0,true,0,'hips');
  part(0,hip+.31,0,.65,.65,.435,coat);
  part(0,hip+.417,.189,.14,.23,.05,paper);
  part(.178,hip+.39,.189,.105,.054,.024,brass,0,false);
  part(0,hip+.935+nod,-.04,.73,.68,.61,hair);
  part(0,hip+.907+nod,.045,.664,.594,.553,skin,0,true,0,'head');
  part(-.104,hip+1.155+nod,.13,.47,.153,.34,hair);
  if(variant===1||variant===3)part(0,hip+1.12+nod,-.264,.38,.33,.35,hair);
  part(0,hip+.837+nod,.313,.071,acting?.talk?.046+.017*Math.sin(time*14):.029,.026,'#a95750');
  const feet=[foot(g,false),foot(g,true)];
  for(const i of [0,1]){
    const sign=i?1:-1,f=feet[i],u=sign*.166;
    if(variant===4||variant===2)part(sign*.119,hip+.93+nod,.293,.18,.155,.035,navy);
    part(sign*.119,hip+.928+nod,.298,.079,blink?.012:.096,.059,ink);
    if(!blink)part(sign*.118,hip+.944+nod,.327,.021,.022,.013,paper);
    part(sign*.328,hip+.89,.02,.106,.15,.084,skin);
    const thigh=f.thigh*(1-sit)-1.435*sit, shin=(f.thigh+f.knee)*(1-sit);
    const ky=hip-Math.cos(thigh)*staff.segment,kz=-Math.sin(thigh)*staff.segment;
    part(u,(hip+ky)/2,kz/2,.224,.431,.22,navy,thigh);
    const ay=ky-Math.cos(shin)*staff.segment,az=kz-Math.sin(shin)*staff.segment;
    part(u,(ay+ky)/2,(az+kz)/2,.19,.401,.197,navy,shin);
    part(u,ay-.006,az+.064,.24,.132,.336,ink,f.pitch,true,0,i?'foot-R':'foot-L');
    if(acting&&(acting.holding||!moving&&(active||acting.talk||acting.listen))){
      const typing=active&&!acting.talk&&!acting.listen&&!acting.holding;
      const writing=typing&&acting.note&&cycle<3.3;
      const mouse=typing&&cycle>=4.4&&cycle<6.7&&sign>0;
      const tick=Math.max(0,Math.sin(time*16+sign*1.4));
      const z=mouse?.428+.012*Math.cos(time*4):.426+.01*Math.cos(time*3+sign);
      let wrist:[number,number,number]=[sign*.176,1.057+(typing&&cycle<4.1?.038*tick:.028),z/size];
      if(mouse)wrist=[(.316+mouseX)/size,1.069,z/size];
      if(writing)wrist=sign<0?[-.455,1.093,.475]:[-.185,1.074,.479];
      if(acting.holding)wrist=[sign*.269,1.12,.418];
      else if(acting.talk||acting.listen)wrist=[sign*.31,acting.talk&&sign===1?1.18+.04*Math.sin(time*4):.92,.29];
      reach(part,sign,hip+.49,wrist,coat,skin);
      if(writing&&sign<0)part(wrist[0],wrist[1]+.044,wrist[2]+.04,.023,.235,.024,brass,-.32,false);
      continue;
    }
    const arm=cart?-1.26:tray?-.49:active?-.64+sign*.09*Math.sin(time*9):-feet[1-i].z*1.57;
    const fore=cart?-1.64:tray?-1.58:active?-1.75:arm-.16;
    const ey=hip+.501-staff.arm*Math.cos(arm),ez=-staff.arm*Math.sin(arm);
    const handY=ey-.26*Math.cos(fore),handZ=ez-.26*Math.sin(fore);
    part(.34*sign,(hip+.501+ey)/2,ez/2,.183,.36,.17,coat,arm);
    part(.34*sign,(ey+handY)/2,(ez+handZ)/2,.151,.325,.143,coat,fore);
    part(.34*sign,handY,handZ,.152,.151,.152,skin,0,true,0,i?'hand-R':'hand-L');
  }
  if(acting?.holding){
    const tablet=acting.holding.endsWith('/tray');
    part(0,1.12,.423,.487,.398,.042,tablet?navy:wood,-.16,false,0,'carried');
    part(0,1.125,.453,.439,.32,.026,tablet?'#7a9e99':paper,-.16,false);
    if(tablet)for(const u of [-.12,0,.12])part(u,1.109,.474,.089,.085,.031,brass);
  }
  if(tray){
    // The tray stays level, with the rim supported at both palms during the step.
    const y=hip+.501-staff.arm*Math.cos(.49)-.26*Math.cos(1.58)+.068;
    part(0,y,.439,.773,.036,.435,brass,0,false);
    for(const u of [-.195,.185]){
      part(u,y+.033,.43,.274,.038,.227,paper);
      part(u,y+.108,.43,.177,.145,.158,paper);
      part(u,y+.167,.43,.136,.047,.111,wood);
    }
    part(0,y+.055,.57,.138,.067,.112,'#dc9e61');
  }
  if(cart){
    part(0,.58,.95,.84,.78,.68,green,0,false);
    part(0,1.08,.54,.78,.055,.055,brass,0,false);
    for(const u of [-.33,.33]){
      part(u,.825,.54,.06,.54,.06,brass,0,false);
      for(const v of [.73,1.16])part(u,.094,v,.086,.188,.188,ink,g.distance/.094);
    }
    for(const y of [1.04,1.16])part(0,y,.99,.75,.11,.49,paper,0,false);
  }
}
function employeePoint(p:Worker,work:Workflow,task?:Job,minute=work.cursor){
  const o=offices[p.room],station=o.stations[p.slot],m=Math.floor(minute)%1440;
  let [x,z]=station.seat;
  if(hotelShift(m)!=='office')return {x,z,walking:false,seated:false,present:false,resting:false};
  const last=task?.history.at(-1),back=last?.step==='reply'&&work.cursor-last.at<2;
  if(m>=720&&m<810){
    const loc=lunchPosition(p.room,p.slot,m);
    return {...loc,seated:!loc.walking,present:true};
  }
  const e=task?.exchange;
  if(e&&e.phase!=='filed'&&officeHours(m)){
    const moving=e.carrier===p.id&&['collect','bring','show','insert','return','submit','read','feedback','back'].includes(e.phase);
    return {x:moving?e.at[0]:x,z:moving?e.at[1]:z,walking:!!moving,seated:!moving,present:true,resting:false};
  }
  let walk=0;
  if(officeHours(m)&&(task?.status==='consult'||back)){
    walk=back?1-(work.cursor-last.at+.5)/2:last?.step==='walk'?Math.min(1,(work.cursor-last.at+.5)/2):1;
  }
  if(walk){
    x+=(o.x-x)*Math.min(1,walk*2);
    z+=((o.z-o.side*.95)-z)*Math.max(0,walk*2-1);
  }
  return {x,z,walking:walk>0&&walk<1,seated:!walk,present:true,resting:false};
}
export function OfficeScene({world,floor,view,cut=false}:{world:Journey;floor:Floor;view?:View;cut?:boolean}){
  view=world.get().observation;
  const {office,briefing}=useHotelShift();
  // Tours have no executive task engine. Project the actual roster onto PA01
  // without starting a second business simulation or writing to world.work.
  const projection=useMemo(()=>newWork(1),[]);
  const w=world.projectingOffices?projection:world.work!;
  const focus=view&&resolveView(world.work,view),room=focus?.room;
  const anchors=useMemo(()=>{
    const map=new Map<string,Object3D>();
    for(const p of workforce){
      if(offices[p.room].floor!==floor)continue;
      const node=new Object3D();
      node.visible=false;node.name='office/'+p.id;
      node.userData={aureliaStaff:true,staffId:p.id,staffName:p.name,role:p.role,
        shiftId:'office-09-18',anchorId:'station/'+p.room+'/'+p.slot,ambient:'desk'};
      map.set(p.id,node);
    }
    return map;
  },[floor]);
  const rooms=offices.filter(o=>o.floor===floor);
  const poses=useMemo(()=>{
    let list=actors.get(world);
    if(!list){list=new Map();actors.set(world,list);}
    return list;
  },[world]);
  const index=useRef({minute:-1,count:0,assigned:new Map<string,Job>(),link:new Map<string,Job>(),leads:new Set<string>()});
  useLayoutEffect(()=>()=>{
    anchors.forEach((_,id)=>poses.delete(id));
    index.current.minute=-1;
  },[poses,anchors,w,office]);
  const POV=!view&&!cut;
  const speakers=w?.tasks.filter(t=>rooms.some(o=>o.index===employee(t.owner)?.room)&&t.history.length&&
    w.cursor-t.history.at(-1)!.at<=1).map(t=>t.history.at(-1)!).sort((a,b)=>b.at-a.at||
      Number(b.who===focus?.id)-Number(a.who===focus?.id));
  const reply=world.speechBubble;
  const msg=reply&&reply.id===focus?.id?{who:reply.id,text:reply.text}:speakers?.find(e=>{
    const sender=employee(e.who);
    if(!sender||w?.absent.includes(e.who))return false;
    const o=offices[sender.room];
    if(room!==undefined&&sender.room!==room)return false;
    if(POV&&world.localView().room!==o.index)return false;
    // In a tracked shot a colleague at the far desk may be outside the frame.
    // Department shots still show the conversation across all five desks.
    return !focus?.id||focus.id===sender.id;
  });
  const who=employee(msg?.who??focus?.id??'');
  const showPeople=useContext(PeopleLayer);
  const spot=who&&w&&rooms.some(o=>o.index===who.room)?employeePoint(who,w,w.tasks.find(t=>t.exchange?.carrier===who.id&&t.exchange.phase!=='filed')??w.tasks.find(t=>t.assignee===who.id&&t.status!=='done')):undefined;
  const roster:readonly string[]=briefing?departmentHeads:world.get().executiveRoster??[];
  return <>
    <Joinery floor={floor} cut={cut||!!view}/>
    {Array.from(anchors,([id,node])=><primitive key={id} object={node}/>)}
    {rooms.map(o=><FinishPlane key={o.index} area={[o.x,o.z,o.w-.14,o.d-.14]} y={.037} kind={o.index<3?'stone':'timber'}/>)}
    <Blocks capacity={1200} floor={floor} world={world} draw={box=>{
      rooms.forEach(o=>furniture(box,o));
    }}/>
    <Blocks capacity={320} floor={floor} world={world} revision={briefing?-3:office?w.cursor:-2} draw={box=>{
      const tasks=new Map(w.tasks.map(t=>[t.assignee,t]));
      for(const p of workforce){
        const o=offices[p.room];if(o.floor!==floor||o.index===0)continue;
        const {desk:[x,z],yaw}=o.stations[p.slot],job=tasks.get(p.id);
        const on=office&&!(world.work??w).absent.includes(p.id)&&!(briefing&&p.slot===4&&departmentHeads.includes(p.role));
        const sn=Math.sin(yaw),cs=Math.cos(yaw);
        const panel=(u:number,y:number,v:number,width:number,h:number,c:string,key:string)=>{
          box(x+u*cs+v*sn,y,z+v*cs-u*sn,width,h,.009,c,p.id,0,yaw,false,key);
        };
        panel(0,1.18,.072,.694,.38,on?'#276162':ink,'screen');
        if(!on||!job)continue;
        const r=job.progress/job.needed;
        panel(.29-r*.29,1.063,.061,.58*r+.008,.029,brass,'progress');
        for(let i=0;i<3;i++)panel(.046*i,1.293-i*.054,.061,.55-i*.093,.014,paper,'line'+i);
        if(job?.exchange&&job.exchange.versions.length>1)panel(-.19,1.213,.047,.16,.145,'#e39454','asset');
      }
    }}/>
    <Blocks capacity={2300} floor={floor} world={world} animated anchors={anchors} revision={Number(office)} draw={(box,time,dt)=>{
      projection.cursor=Math.floor(world.city.minute);
      const work=world.projectingOffices?projection:world.work!;
      const projected=work===projection;
      const avatar=(part:Cube,id:string,x:number,z:number,side:number,coat:string,clock:number,seated:boolean,active:boolean,_walking:boolean,prop?:'cart'|'tea')=>{
        const pose=poses.get(id)??poseAt(x,z);poses.set(id,pose);
        drawWorker(part,id,x,z,side,coat,clock,seated,active,pose,Math.min(dt,.1),prop);
      };
      const ix=index.current;
      if(ix.minute!==work.cursor||ix.count!==work.tasks.length){
        ix.count=work.tasks.length;
        ix.minute=work.cursor;ix.assigned.clear();ix.link.clear();ix.leads.clear();
        for(const t of work.tasks)if(t.status!=='done'){
          if(!ix.assigned.has(t.assignee))ix.assigned.set(t.assignee,t);
          ix.leads.add(t.leader);
          if(t.exchange&&t.exchange.phase!=='filed'){
            for(const k of [t.assignee,t.exchange.carrier,t.exchange.partner])ix.link.set(k,t);
          }
        }
      }
      const tween=(id:string,x:number,z:number)=>{
        const last=poses.get(id)??poseAt(x,z);
        if(dt&&last&&Math.abs(work.cursor-last.time)<4&&Math.hypot(x-last.x,z-last.z)<6){
          const r=Math.min(1,Math.min(dt,.1)*staff.speed/Math.max(.001,Math.hypot(x-last.x,z-last.z)));
          x=last.x+r*(x-last.x);z=last.z+r*(z-last.z);
        }
        last.x=x;last.z=z;last.time=work.cursor;poses.set(id,last);return {x,z};
      };
      // Behind the solid vestibule wall: skip only the instance upload, never the shift simulation.
      const occluded=floor===1&&world.actor.at[1]>-3.6&&POV;
      if(!occluded)for(const p of workforce){
        const o=offices[p.room];
        if(!rooms.includes(o))continue;
        // During inspection the four linen assistants cover the four guest floors.
        if(projected&&o.index===0&&p.slot<4)continue;
        const a=o.stations[p.slot],job=ix.assigned.get(p.id),handover=ix.link.get(p.id),e=handover?.exchange;
        const loc=employeePoint(p,work,handover??job,world.city.minute);
        const onTrip=work.trips.some(t=>t.actor===p.role&&(!t.finished||work.cursor-t.finished<=3));
        const present=loc.present&&!(world.work??work).absent.includes(p.id)&&!((onTrip||roster.includes(p.role))&&person(p.role)?.name===p.name);
        const turn=e&&['show','insert','read','feedback'].includes(e.phase);
        const contact=turn&&(e.carrier===p.id||e.partner===p.id);
        const typing=present&&o.index!==0&&loc.seated&&!loc.resting&&!contact&&(
          !job||
          !e&&job?.status==='active'||e?.phase==='revise'&&p.id===handover?.assignee||
          p.slot===4&&ix.leads.has(p.id));
        const clock=time+p.slot*1.793+p.room*.83,cycle=clock%7.7;
        const [sx,sz]=a.seat,previous=poses.get(p.id);
        const yaw=a.yaw,sn=Math.sin(yaw),cs=Math.cos(yaw);
        const empty=present&&!loc.seated;
        const chair=previous?.slide??0;
        const pull=!dt?0:chair+Math.max(-dt*.37,Math.min(dt*.37,(empty?.19:0)-chair));
        const item=(key:string,u:number,y:number,v:number,w:number,h:number,d:number,c:string)=>
          box(sx+u*cs+v*sn,y,sz+v*cs-u*sn,w,h,d,c,p.id,0,yaw,false,key);
        if(o.index!==0){
        item('chair',0,.469,-pull,.52,.108,.51,p.slot===4?navy:green);
        item('pedestal',0,.239,-pull,.089,.42,.092,navy);
        item('chair-base',0,.069,-pull,.42,.064,.425,navy);
        item('back',0,.747,-.245-pull,.51,.55,.084,p.slot===4?navy:green);
        item('mouse',.316+(typing&&cycle>=4.4&&cycle<6.7?.029*Math.sin((cycle-4.4)*5):0),.836,.428,.085,.051,.111,ink);
        }
        if(!present)continue;
        const seek=previous&&Math.abs(work.cursor-previous.time)>3;
        const {x,z}=tween(p.id,loc.x,loc.z);
        const pose=poses.get(p.id)!;pose.slide=pull;
        if(seek||!dt&&previous&&(previous.gait.x!==x||previous.gait.z!==z)){
          pose.sit=Number(loc.seated&&o.index!==0);pose.yaw=yaw;pose.gait=newGait();
        }
        let face=loc.walking?pose.yaw:yaw;
        if(contact){
          const [px,pz]=e.carrier===p.id?o.stations[employee(e.partner)!.slot].seat:e.at;
          face=Math.atan2(px-x,pz-z);
        }
        if(!Number.isFinite(face))face=yaw;
        const talking=world.speechBubble?.id===p.id||msg?.who===p.id||!!contact&&handover?.history.at(-1)?.who===p.id;
        const holding=e?.carrier===p.id?e.holding:e?.partner===p.id&&e.phase==='feedback'?handover!.id:undefined;
        if(loc.resting){
          box(x,.685,z+o.side*.31,.43,.035,.27,paper,p.id);
          box(x-.09,.732,z+o.side*.31,.16,.07,.16,wood,p.id);
        }
        drawWorker(box,p.id,x,z,o.side,p.slot===4?navy:['#765668',green,'#486489','#99633c'][p.slot],clock,o.index!==0&&loc.seated,typing,pose,Math.min(dt,.1),undefined,{
          slot:p.slot,yaw:face,talk:talking,listen:!!contact&&!talking,holding,note:p.slot===3
        });
        anchors.get(p.id)!.userData.seated=o.index!==0&&loc.seated&&!loc.resting&&pose.sit>.99;
      }

      for(const t of work.trips){
        if(t.finished&&work.cursor-t.finished>3&&t.id!==focus?.trip?.id)continue;
        const pos=place(t);
        if(pos.floor!==floor)continue;
        const leg=cabinLeg(t);
        const {x,z}=tween(t.actor,pos.x,pos.z);
        const y=leg?world.staffCabin.y-level(floor).elevation:pos.y===undefined?0:pos.y-level(floor).elevation;
        const part:Cube=(x,h,z,...rest)=>box(x,h+y,z,...rest);

        const prop=t.id.endsWith('/linen')?'cart':t.id.endsWith('/tea')?'tea':undefined;
        avatar(part,t.actor,x,z,1,paper,time,false,false,!t.reason&&!t.finished,prop);
        if(!prop)part(x+.38,.67,z,.32,.34,.39,wood,t.actor);
      }

      for(const p of posts){
        if(p.id==='A65'||floor!==p.floor||work.absent.includes(p.id)||roster.includes(p.id))continue;
        const minute=work.cursor%1440;
        if(minute<p.begin||minute>=p.end)continue;
        const check=work.posts?.find(e=>e.id===Math.floor(work.cursor/1440)+'/'+p.id);
        if(!check||check.summary==='Chờ người thay')continue;
        const active=check.status==='checking';
        avatar(box,p.id,p.x,p.z,1,green,time,false,active,false);
        if(active)box(p.x,.81,p.z+.41,.37,.035,.27,paper,p.id);
      }

      if(world.get().management&&view&&floor===world.get().floor&&world.get().stage!=='arrival'){
        const [x,z]=world.actor.at,pose=poses.get('GM')??poseAt(x,z);
        poses.set('GM',pose);
        drawWorker(box,'GM',x,z,1,navy,time,world.seated,false,pose,dt,undefined,
          {yaw:world.actor.look,slot:4,talk:false,listen:false,note:false});
      }
    }}/>
    {world.get().management&&focus?.floor===floor&&view&&!view.local&&view.labels!==false&&room===undefined&&!focus?.trip&&rooms.map(o=><Html key={o.index} center position={[o.x,1.1,o.door[1]-o.side*.65]} zIndexRange={[8,5]}>
      <button className="oa-tag oa-dept" title={o.name} data-compact={floor===1} aria-label={o.name} onClick={()=>world.observe({room:o.index,floor})}><span>{o.name}</span><small>{['BP','KT','F&B','AN','KT₫','NS','KD','MKT','HC'][o.index]}</small></button>
    </Html>)}
    {showPeople&&(!view||focus?.floor===floor)&&view?.labels!==false&&who&&spot?.present&&!w?.absent.includes(who.id)&&(view?room!==undefined&&!view.close&&!!(msg||focus?.id):Math.hypot(world.actor.at[0]-spot.x,world.actor.at[1]-spot.z)<5)&&
      <Html center position={[spot.x,2.16,spot.z]} pointerEvents="none" occlude={POV} zIndexRange={[11,8]}>
        <div className="oa-bubble"><b>{who.name}</b>{msg&&<div>{msg.text}</div>}</div>
      </Html>}
  </>;
}
// Offsets are presentation only. All selections use the physical floor and instance ID.
// Lift the exploded plan clear of the trees and the surrounding streets.
import {useTourMotion} from './useTourMotion';
import {tourLens} from './tourCamera';
import {ceremonyTargets} from './Banquet';
export function OperationsScene({world,view,tour,enabled}:{world:Journey;view:View;tour:boolean;enabled:boolean}){
  const {floor,room,point,trip,id}=resolveView(world.work,view);
  const {camera,gl,size,invalidate}=useThree();
  const lens=camera as PerspectiveCamera;
  const box=room===undefined?undefined:offices[room];
  const who=id?employee(id):undefined;
  const player=world.actor;
  const ctrl=useRef<OrbitControls|null>(null);
  const frame=useMemo(()=>({
    eye:new Vector3(),anchor:new Vector3(),last:new Vector3(),dir:new Vector3(),target:new Vector3(),
    manual:false,ready:false
  }),[floor,room,view.job,view.person,view.local,view.hall,view.revision,view.top,view.close,size.width,size.height]);
  const motion=useTourMotion(tour,enabled,()=>{frame.manual=true;});
  useLayoutEffect(()=>{
    motion.clear();
    const dir=lens.getWorldDirection(frame.dir);
    const rotation=lens.quaternion.clone();
    const controls=ctrl.current=new OrbitControls(lens,gl.domElement);
    controls.mouseButtons.LEFT=MOUSE.ROTATE;
    controls.target.copy(lens.position).addScaledVector(dir,4);
    lens.quaternion.copy(rotation);
    controls.minDistance=1;controls.maxDistance=360;controls.maxPolarAngle=1.51;
    if(tour){
      controls.maxDistance=tourLens.maxDistance;controls.minPolarAngle=.045;
      controls.mouseButtons.MIDDLE=MOUSE.PAN;controls.screenSpacePanning=false;
    }
    controls.enableDamping=true;
    controls.addEventListener('start',()=>{frame.manual=true;});
    return ()=>{controls.dispose();ctrl.current=null;};
  },[lens,gl,frame,tour,motion]);
  useFrame((_,dt)=>{
    const orbit=ctrl.current;
    if(!orbit)return;
    const {eye,anchor,last,dir,target}=frame;
    const body=id&&actors.get(world)?.get(id);
    const y=level(floor).elevation;
    const guestPlan=floor&&level(floor).kind==='room'&&!view.local&&!point&&!id;
    const look=view.local?player.look:box?.side===-1?0:Math.PI;
    const sx=Math.sin(look),sz=Math.cos(look);
    if(body&&who)anchor.set(body.x,y+1,body.z);
    else if(point)anchor.set(point.x,trip&&cabinLeg(trip)?world.staffCabin.y+1:y+1,point.z);
    else if(box)anchor.set(box.x,y+.85,box.z);
    else if(view.local)anchor.set(player.at[0]+sx*2,y+.74,player.at[1]+sz*2);
    else if(guestPlan)anchor.set(0,y+.46,-7.2);
    else anchor.set(0,y+.55,-7.2);
    const local=box||view.local||point;
    const extent=floor===1?33:31;
    const scale=Math.max(1,(guestPlan?.84:local?1:1.48)/(size.width/size.height));
    const boom=(id?3.5:local?6:extent)*scale;
    if(view.close&&body&&who&&box){
      const sign=who.slot%2?-1:1;
      eye.copy(anchor).add(dir.set(sign*1.12,.57,box.side*.64));
      anchor.z+=box.side*.23;
    }else eye.copy(anchor).add(dir.set(-sx,0,-sz).multiplyScalar(view.top?.001:boom*(local?.67:.61)));
    if(!(view.close&&body&&who&&box))eye.y+=boom*(view.top?1.15:local?.86:1.12);
    if(floor===7&&view.hall!==undefined){
      // Follow the actual pair even when the timeline is paused or scrubbed.
      const couple=ceremonyTargets.get(world)?.get(view.hall);
      const x=view.hall?5.78:-5.78;
      if(couple?.visible){
        couple.getWorldPosition(anchor);anchor.y+=.84;
      }else anchor.set(x,y+1.1,2.55);
      const distance=Math.max(1,size.height/size.width)*4.65;
      eye.set(anchor.x+.14,anchor.y+(view.top?distance:1.02),anchor.z-(view.top?.01:distance));
    }
    if(frame.manual){
      if(frame.ready&&id){target.subVectors(anchor,last);orbit.target.add(target);lens.position.add(target);}
      if(tour&&enabled&&motion.move(lens.position,orbit.target,dt))invalidate();
      orbit.update();
      if(tour)motion.constrain(lens.position,orbit.target);
    }else{
      const k=1-Math.exp(-Math.min(.066,dt)*8);
      lens.position.lerp(eye,k);orbit.target.lerp(anchor,k);lens.lookAt(orbit.target);
      const fov=view.close?54:local?65:47;
      lens.fov+=(fov-lens.fov)*k;lens.updateProjectionMatrix();
    }
    lens.getWorldDirection(dir);
    Object.assign(world.watchCamera,{x:lens.position.x,z:lens.position.z,look:Math.atan2(dir.x,dir.z)});
    last.copy(anchor);frame.ready=true;
  },-.1);
  return null;
}
