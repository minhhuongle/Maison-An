import {useOperations} from './useOperations';
import {ExpansionDesk} from './ExpansionDesk';
import {SpeedDrop} from '../../SpeedDrop';
import {useLandingLanguage} from '../../../../i18n/LandingLanguageContext';
import {useTourMusicFocus} from '../../music/TourMusic';

import {lightingAtMinute,type Lighting} from '../../showcaseState';
import {responseDelay} from '../boardroomWalk';
import {Observation} from './Observation';
import {resolveView} from '../../OperationsScene';
import {employee} from './officeWork';
import {person} from './staffDirectory';
import {normalize} from './knowledge';
import {useMemo,useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore,type KeyboardEvent,type PointerEvent} from 'react';
import {BookOpen,ChartNoAxesCombined,ChevronLeft,ChevronRight,ContactRound,Expand,Inbox,MessagesSquare,Minus,BriefcaseBusiness,Mic,MicOff,Phone,Settings2,Smartphone,Wallet, X} from 'lucide-react';
import {executiveFloor} from '../../building';
import {identity} from '../../../../config/identity';
import {useBoardroomSpeech} from './useBoardroomSpeech';
import {Execution} from './WorkspaceApps';
import {ListChecks} from 'lucide-react';

import type {Journey,Snapshot} from '../../journey';
import {shotNames} from '../executiveCamera';
import {agent} from './registry';
import {snapshotAt} from './business';
import {metrics} from './operations';
import type {AgentId} from './scenarios';
import {address,nameOf,time,Workspace} from './workspace';
import {useAdvisor} from './useAdvisor';
import {EmailDialog} from './EmailDialog';
import {emailIntent} from './mailDraft';
import {Calls,Chat,Contacts,Finance,Mail,Minutes,ProfileForm,Reports,Settings,type App,type AppProps} from './WorkspaceApps';
import {MaisonPhone} from './MaisonPhone';
import {counter} from '../../commerce/store';
import {ArrivalActivity} from '../../commerce/ArrivalActivity';
import {WordNotice} from '../../commerce/Director';
import '../management.css';
import './workspace.css';

const apps={
  chat:['Tin nhắn',MessagesSquare,Chat],contacts:['Danh bạ',ContactRound,Contacts],calls:['Cuộc gọi',Phone,Calls],
  mail:['Thư',Inbox,Mail],bi:['Báo cáo BI',ChartNoAxesCombined,Reports],finance:['Tài chính',Wallet,Finance],
  meeting:['Biên bản',BookOpen,Minutes],execution:['Thực thi',ListChecks,Execution],settings:['Cài đặt',Settings2,Settings],
} as const;
function openStore(){try{return new Workspace(localStorage);}catch{return new Workspace();}}
function trap(e:KeyboardEvent<HTMLElement>){
  if(e.key!=='Tab')return;
  const list=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:enabled,input:enabled,select:enabled,summary')).filter(el=>el.getClientRects().length);
  if(!list.length)return;
  if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1)?.focus();}
  if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0].focus();}
}
function Device({phone,initial,close,restart,...props}:Omit<AppProps,'go'>&{phone:boolean;initial:App;close:()=>void;restart:()=>void}){
  const {board,advisor}=props;
  const [app,set]=useState(initial),[full,expand]=useState(false),[mini,minimize]=useState(false);
  const [offset,move]=useState([0,0]);
  const drag=useRef<number[]|undefined>(undefined),panel=useRef<HTMLDivElement>(null),root=useRef<HTMLDivElement>(null),content=useRef<HTMLDivElement>(null);
  const go=(next:App)=>{set(next);minimize(false);advisor.setError('');if(content.current)content.current.scrollTop=0;};
  const s=board.data,view=apps[app],Component=view[2];
  useLayoutEffect(()=>{
    root.current?.focus({preventScroll:true});
    const resize=new ResizeObserver(()=>move([0,0]));
    if(root.current)resize.observe(root.current);
    return()=>resize.disconnect();
  },[]);
  function begin(e:PointerEvent<HTMLElement>){
    if(phone||full||!root.current||root.current.clientWidth<670||(e.target as HTMLElement).closest('button'))return;
    drag.current=[e.clientX-offset[0],e.clientY-offset[1]];
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function slide(e:PointerEvent<HTMLElement>){
    if(!drag.current||!panel.current||!root.current)return;
    const dx=(root.current.clientWidth-panel.current.clientWidth)/2-7;
    const dy=(root.current.clientHeight-panel.current.clientHeight)/2-7;
    move([Math.max(-dx,Math.min(dx,e.clientX-drag.current[0])),Math.max(-dy,Math.min(dy,e.clientY-drag.current[1]))]);
  }
  return <div className="lx lx-shade" ref={root} role="dialog" aria-modal="true" aria-label={phone?identity.phone:identity.os} tabIndex={-1}
    onKeyDown={e=>{trap(e);if(e.key==='Escape'){e.stopPropagation();close();}}}>
    <div className={phone?'lx-phone':'lx-desktop'} data-device={phone?'phone':'desktop'} data-full={full} ref={panel}
      style={{transform:full?'none':'translate('+offset[0]+'px,'+offset[1]+'px)'}}>
      <header onPointerDown={begin} onPointerMove={slide} onLostPointerCapture={()=>{drag.current=undefined;}}>
        <b>{phone?identity.phone:identity.desktop}</b>{!phone&&<small>{identity.os}</small>}<small>{time(s.minute)}</small>
        <span className="lx-fill"/>
        {!phone&&<><button aria-label="Thu gọn" onClick={()=>minimize(!mini)}><Minus size={17}/></button>
          <button aria-label="Đổi kích thước" onClick={()=>{expand(!full);minimize(false);move([0,0]);}}><Expand size={16}/></button></>}
        <button aria-label="Đóng thiết bị" data-exit onClick={close}><X size={18}/></button>
      </header>
      <div className="lx-layout">
        <nav aria-label="Ứng dụng">{(Object.keys(apps) as App[]).map(k=>{
          const [title,Icon]=apps[k];
          return <button key={k} aria-pressed={!mini&&app===k} data-app={k} onClick={()=>go(k)}>
            <Icon size={18}/><span>{title}</span>{k==='mail'&&board.unread>0&&<i>{board.unread}</i>}
          </button>;
        })}</nav>
        <div className="lx-main">
          <div className="lx-title"><strong>{view[0]}</strong><small>Dữ liệu phiên</small></div>
          {!board.saved&&<small role="alert">Phiên này chỉ được giữ trong bộ nhớ.</small>}
          {advisor.error&&<p role="alert">{advisor.error}</p>}
          <div ref={content} className="lx-content" data-window={app}>
            {mini?<button onClick={()=>minimize(false)}>Mở lại {view[0]}</button>:app==='settings'?<Settings {...{board,advisor,restart}}/>:
              <Component {...props} go={go} restart={restart}/>}
          </div>
        </div>
      </div>
    </div>
  </div>;
}
interface Props {setSeason:(s:Journey['season'])=>void;world:Journey;state:Snapshot;hidden:boolean;reset:()=>void;focusCanvas:()=>void;setPreset:(preset:Lighting)=>void}
export default function ExecutiveWorkspace(props:Props){
  const [draft,compose]=useState('');
  const [lease,setLease]=useState<'open'|'busy'|'wait'>('wait');
  useEffect(()=>{
    if(!navigator.locks){setLease('open');return;}
    let closed=false,release:(()=>void)|undefined;
    const abort=new AbortController();
    const timer=setTimeout(()=>{abort.abort();},12000);
    void navigator.locks.request('maison-an-free-session',{signal:abort.signal},lock=>{
      clearTimeout(timer);
      if(closed)return;
      setLease(lock?'open':'busy');
      if(lock)return new Promise<void>(resolve=>{release=resolve;});
    }).catch(()=>{if(!closed)setLease('busy');});
    return()=>{closed=true;clearTimeout(timer);abort.abort();release?.();};
  },[]);
  if(lease==='wait')return null;
  if(lease==='busy')return <div className="lx lx-shade"><div className="lx-sheet">Phiên đang mở ở thẻ khác. Đóng phiên tại đó rồi mở lại.
    <button onClick={props.reset}>Quay lại</button></div></div>;
  return <>
    <SessionWorkspace {...props} compose={compose}/>
    {draft&&<EmailDialog text={draft} close={()=>compose('')}/>}
  </>;
}
import {estateAt} from '../../estate';
import {ExecutiveEvents} from '../../ExecutiveEvents';
function SessionWorkspace({state,world,hidden,reset,focusCanvas,setPreset,setSeason,compose}:Props&{compose:(text:string)=>void}){
  const {t:tr,language}=useLandingLanguage();
  const en=language==='en';
  const [board]=useState(openStore);
  useLayoutEffect(()=>{
    if(world.autoDirector&&!board.data.profile&&!board.blocked)board.setProfile('Giám đốc','Giám đốc',480);
  },[world,board]);
  useEffect(()=>counter.bind(board,'gm'),[board]);
  useLayoutEffect(()=>{
    board.liftInUse=()=>world.liftInUse()||world.get().lift.phase!=='idle';
    world.canInspectEmptyRoom=id=>{
      const {minute,pa01}=board.data;
      const {book,error}=counter.read();
      return !!book&&!error&&!book.rooms[id]&&(pa01.nights[Math.floor(minute/1440)]?.[id]?.state??'available')==='available'&&
        !book.folios.some(f=>f.room===id&&f.state==='in');
    };
    return ()=>{board.liftInUse=undefined;world.canInspectEmptyRoom=undefined;};
  },[board,world]);
  board.inside=state.floor===executiveFloor&&!!state.boardroomInside;
  board.ready=world.executiveReady;
  const revision=useSyncExternalStore(board.subscribe,board.snapshot);
  const s=board.data,advisor=useAdvisor(board,compose),m=board.meeting;
  const [bag,pack]=useState(false),[rate,speed]=useState(1),[preview,review]=useState<number>();
  const [target,setTarget]=useState<number>();
  const [drag,seek]=useState<number>();
  const clock=s.minute%1440;
  const shown=drag??((preview??target??s.minute)%1440);
  const visualMinute=s.minute-clock+shown;
  const estate=useMemo(()=>estateAt(s.id,visualMinute),[s.id,visualMinute]);
  useLayoutEffect(()=>{
    world.cityCalendar={session:s.id,day:Math.floor(visualMinute/1440)};
    world.estate=estate;
    return()=>{world.estate=undefined;world.cityCalendar=undefined;};
  },[world,estate,s.id,visualMinute]);
  useLayoutEffect(()=>{
    if(world.readPreview()!==undefined)return;
    if(drag===undefined)world.festival.sync(s.id,visualMinute,estate,performance.now()/1000);
    else world.festival.stop();
  },[world,estate,s.id,visualMinute,drag]);
  useLayoutEffect(()=>()=>world.festival.reset(),[world]);
  const [people,select]=useState<AgentId[]>([]),[speaker,setSpeaker]=useState<AgentId>(),[tour,play]=useState(false);

  useLayoutEffect(()=>{
    board.officeInput=()=>({
      gm:{at:world.actor.at,floor:world.get().floor},rate,
      book:counter.read().book,files:counter.read().mail.filter(a=>a.state==='ready').slice(0,2).map(a=>a.name)
    });
    board.followOfficeJob=id=>{
      world.setManagementSurface();
      world.observe({floor:world.get().floor,job:id});focusCanvas();
    };
    return ()=>{board.officeInput=undefined;board.followOfficeJob=undefined;};
  },[board,world,rate,focusCanvas]);
  const period=s.profile?lightingAtMinute(shown):undefined;
  useLayoutEffect(()=>{if(period)setPreset(period);},[period,setPreset]);
  const history=preview===undefined?undefined:snapshotAt(s.business,preview);
  useLayoutEffect(()=>{world.timelineMinute=drag!==undefined||preview!==undefined||target!==undefined?shown:undefined;world.simulationMinute=shown;world.work=s.shift.work;world.serviceTime=s.minute;world.refreshView();world.serviceJournal=s.shift.journal;return ()=>{world.timelineMinute=undefined;};},[drag,preview,target,shown,world,s.minute,s.shift]);

  useLayoutEffect(()=>{world.paused=s.business.paused;world.refreshView();return ()=>{world.paused=false;};},[world,s.business.paused]);
  const paused=target!==undefined||s.business.paused||preview!==undefined||drag!==undefined||!s.profile||hidden||board.blocked;
  useOperations(world,board,paused);
  useEffect(()=>{
    if(!bag)return;
    const timer=setTimeout(()=>pack(false),5000);return()=>clearTimeout(timer);
  },[bag]);
  function commit(value:number){
    world.seekScene();
    seek(undefined);
    setTarget(undefined);review(undefined);
    if(value<clock||s.business.paused&&value!==clock)review(s.minute-clock+value);
    else if(value-clock<=30)board.tick(value-clock);
    else setTarget(s.minute-clock+value);
  }
  useEffect(()=>{
    if(target===undefined)return;
    if(board.blocked||!s.profile||target<=s.minute||s.business.paused){setTarget(undefined);return;}
    if(hidden)return;
    // Batch seeks independently of display refresh. board.tick preserves report crossings.
    const id=window.setTimeout(()=>board.tick(Math.min(30,target-board.data.minute)),50);
    return ()=>window.clearTimeout(id);
  },[target,board,hidden,s.minute,s.profile,s.business.paused,board.blocked]);
  const {surface}=state;
  const phone=surface==='phone',shot=state.cinematicShot;
  const close=()=>{voice.cancelMic();voice.stop();advisor.cancel();if(board.call)board.hangup();world.setManagementSurface();focusCanvas();};

  const roster=board.scheduled?'':m?.seats.join(',')??'';
  const ready=world.executiveReady;
  const active=!!board.live&&!board.scheduled;
  function quickCallMeeting(){
    if(board.live&&!board.scheduled)return;
    if(board.call)board.hangup('declined');
    if(s.business.paused){s.business.paused=false;board.saveBusiness()}
    world.dismissMeetingInvite();
    board.quickMeeting();
    if(board.live){world.guideMeeting();focusCanvas()}
  }
  useEffect(()=>{
    if(!active||m?.agenda!=='Giao ban ngay')return;
    const timers=m.seats.map((id,i)=>window.setTimeout(()=>board.acknowledgeCall(m.id,id),responseDelay(i)*1000));
    return ()=>timers.forEach(t=>clearTimeout(t));
  },[active,m?.id,board]);
  const last=s.messages.at(-1);
  const call=board.call;
  const lastSignal=useRef(s.shift.journal.at(-1)?.id);
  useEffect(()=>{
    const signal=s.shift.journal.slice().reverse().find(e=>e.to==='A02'&&(e.action==='review'||e.action==='escalate'));
    if(!signal||signal.id===lastSignal.current||signal.at!==s.minute)return;
    lastSignal.current=signal.id;
    if(board.call||board.live||surface||hidden||!s.profile||state.stage==='cabin')return;
    board.dial([signal.actor],signal.actor);
  },[s.minute,board,s,surface,hidden,state.stage]);
  const [command,commandOpen]=useState(false),[typed,type]=useState(''),[feedback,inform]=useState('');
  const [secretary,redirect]=useState(false),[question,asked]=useState('');
  const watched=state.observation&&resolveView(s.shift.work,state.observation);
  const selected=watched?.id;
  const recipient=selected&&!secretary?selected:undefined;
  const recipientName=recipient&&(state.observation?.station?.label??employee(recipient)?.name??person(recipient as AgentId)?.name);
  const voice=useBoardroomSpeech(board,world,!!s.profile&&!hidden&&!state.panel&&(!surface||phone),setSpeaker);
  useLayoutEffect(()=>{
    world.boardVoiceMuted=voice.mute;
    return ()=>{world.boardVoiceMuted=false};
  },[voice.mute,world]);
  useLayoutEffect(()=>{
    if(hidden||active)world.dismissMeetingInvite();
  },[world,hidden,active]);
  useLayoutEffect(()=>()=>world.dismissMeetingInvite(),[world]);
  useTourMusicFocus({mic:voice.listening,call:!!call,tts:voice.audible});
  useLayoutEffect(()=>{
    world.visitRate=paused?0:rate;
    world.visitMuted=paused||voice.listening||voice.audible||!!call||!!m;
    return ()=>{world.visitMuted=true;world.visitRate=1;};
  },[paused,rate,world,voice.listening,voice.audible,call,m]);
  function resetCommand(){
    voice.cancelMic();voice.edit('');voice.stop();voice.track('');
    inform('');asked('');type('');advisor.setError('');
  }
  function dismiss(){
    resetCommand();commandOpen(false);focusCanvas();
  }
  function sendCommand(text:string){
    if(!text.trim())return;
    if(emailIntent(text)){
      resetCommand();compose(text);return;
    }
    if(!board.canDiscuss||!voice.transcript)voice.cancelMic();
    asked(text);inform('');advisor.setError('');
    if(/^goi (cho )?(chi )?(thu ky|pham hoai chi)$/.test(normalize(text))){
      if(board.call){inform('Đang có cuộc gọi.');return;}
      board.dial(['A05']);world.setManagementSurface('phone');commandOpen(false);type('');return;
    }
    if(recipient){
      try{
        const response=board.contact(recipient,text);
        voice.track(response.request);type('');inform(response.body);
      }catch(error){inform(error instanceof Error?error.message:'Chưa liên hệ được nhân viên.');}
      return;
    }
    const before=s.messages.at(-1);
    if(advisor.submit(text,[],!board.canDiscuss)){
      const response=s.messages.at(-1);
      if(response&&before!==response){
        voice.track(response.request);inform(response.body);type('');
      }
    }
  }
  useEffect(()=>{
    if(command&&voice.transcript&&!surface&&!hidden){
      sendCommand(voice.transcript);voice.edit('');
    }
  },[voice.transcript,surface,command,hidden]);
  useEffect(()=>{
    if(!phone&&call&&call.caller==='A02'){board.hangup();advisor.cancel();}
  },[phone]);
  useLayoutEffect(()=>{world.managementGreeting=s.profile?address(s.profile):'';},[world,s.profile]);
  useLayoutEffect(()=>{
    if(command){resetCommand();commandOpen(false);}
    redirect(false);
  },[selected,!!state.observation,hidden,surface]);
  useEffect(()=>{if(!board.inside){advisor.cancel();setSpeaker(undefined);}},[board.inside]);
  useLayoutEffect(()=>{
    if(!s.profile&&!surface)world.setManagementSurface('objectives');
    if(surface){pack(false);review(undefined);}
  },[s.profile,world,surface]);
  useEffect(()=>{
    if(m?.state==='requested'){const timer=setTimeout(()=>board.prepare(),420);return()=>clearTimeout(timer);}
  },[board,m?.id,m?.state,board.scheduled]);
  useEffect(()=>{
    if(call?.state==='connecting'||call?.state==='ringing'){
      const timer=setTimeout(()=>call.state==='ringing'?board.hangup('missed'):board.connectCall(call.id),call.state==='ringing'?20000:1400);
      return()=>clearTimeout(timer);
    }
  },[board,call?.state,call?.id]);
  useEffect(()=>{world.setExecutiveRoster(roster?roster.split(','):[],[]);},[world,roster,m?.id]);
  useEffect(()=>{
    world.setManagementScene(active?'prepare':m?'depart':undefined,speaker,0,m?.state==='active'&&board.inside);
  },[world,active,m?.state,speaker,board.inside]);
  useEffect(()=>{
    if(!speaker||voice.turn)return;
    const timer=setTimeout(()=>setSpeaker(undefined),6500);return()=>clearTimeout(timer);
  },[speaker,last?.id,voice.turn]);
  useEffect(()=>{
    const row=s.messages.find(e=>e.id===s.opened)??last;
    if(row?.board){world.setExecutiveBoard({...row.board,presenter:nameOf(row.from),value:row.body.slice(0,80)});return;}
    const k=row?.report?.values??metrics(s.ops,7);
    world.setExecutiveBoard({title:row?.reference??identity.hotel,period:(row?.report?.days??7)+' ngày · '+time(row?.report?row.minute:s.minute),source:'Dự phóng · v'+(row?.report?row.version:s.ops.version),
      presenter:row?nameOf(row.from):identity.product,unit:'triệu ₫ / %',value:row?.body.slice(0,80)??'Điều hành',
      rows:Object.entries(k).flatMap(([key,value])=>value===null?[]:[{label:({revenue:'Doanh thu',occupancy:'Công suất',adr:'ADR',revpar:'RevPAR'} as Record<string,string>)[key],value}])});
  },[world,revision]);
  useEffect(()=>{
    if(!tour||shot===undefined||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const timer=setTimeout(()=>{if(shot===7){world.present();play(false);}else world.present(shot+1);},4500);
    return()=>clearTimeout(timer);
  },[shot,world,tour]);
  useEffect(()=>{
    if(surface==='document'&&state.managementRoleCard&&agent(state.managementRoleCard))select([state.managementRoleCard as AgentId]);
    if(surface==='inspection')select([state.floor===5?'A65':'A31']);
  },[surface,state.managementRoleCard,state.floor]);
  function restart(){
    advisor.disconnect();advisor.setError('');select([]);setSpeaker(undefined);board.reset();pack(false);world.startManagement();
  }
  const [startAt,setStart]=useState('08:55');
  const first=!s.profile;
  if(board.blocked)return <div className="lx lx-shade"><div className="lx-sheet">Phiên đã thay đổi hoặc không thể đọc. Bản đã lưu được giữ nguyên. <button onClick={reset}>Quay lại</button></div></div>;
  if(first&&world.autoDirector)return null;
  if(first)return <div className="lx lx-shade lx-welcome" role="dialog" aria-modal="true" aria-label="Hồ sơ Giám đốc" onKeyDown={e=>{
    trap(e);if(e.key==='Escape'){e.preventDefault();e.stopPropagation();reset();}
  }}>
    <section><small>{identity.product}　/　{identity.hotel}</small><h3>Chào Giám đốc</h3>
      <p>Đội ngũ nên gọi bạn thế nào? Bạn có thể dùng biệt danh.</p>
      {s.visitor?<small>Cùng phiên khách · {time(s.minute)}</small>:<label>Giờ vào ca <input type="time" value={startAt} onChange={e=>setStart(e.target.value)}/></label>}
      <small>1× · 2 giây thực tương ứng 1 phút trong ca</small>
      <ProfileForm save={p=>{board.setProfile(p.name,p.honorific,startAt?Number(startAt.slice(0,2))*60+Number(startAt.slice(3)):535);close();}}/>
      <div className="lx-row"><small>Dữ liệu phiên</small><span className="lx-fill"/><button onClick={reset}>Quay lại</button></div>
    </section>
  </div>;
  if(hidden||state.panel)return null;
  if(shot!==undefined)return <div className="mg-cinema"><strong>{shotNames[shot][0]}</strong><div className="mg-row">
    <button aria-label="Góc trước" onClick={()=>world.present((shot+7)%8)}><ChevronLeft size={14}/></button>
    <button aria-label="Góc tiếp" onClick={()=>world.present((shot+1)%8)}><ChevronRight size={14}/></button>
    {!matchMedia('(prefers-reduced-motion: reduce)').matches&&<button aria-pressed={tour} onClick={()=>play(!tour)}>Auto Tour</button>}
    <button onClick={()=>{world.present();play(false);focusCanvas();}}>Về ghế GM</button>
  </div></div>;
  if(surface==='pantry')return <div className="lx lx-shade"><section className="lx-sheet"><b>Pantry · Dữ liệu phiên</b>
    <div className="lx-row">{(['water','coffee','tea'] as const).map((k,i)=><button key={k} onClick={()=>{world.servePantry(k);focusCanvas();}}>{['Nước','Cà phê','Trà'][i]}</button>)}<button onClick={close}>Đóng</button></div></section></div>;
  if(surface==='map')return <div className="lx lx-shade"><div className="lx-sheet"><b>Chọn sơ đồ bên dưới khung 3D để xem lộ trình.</b><button onClick={close}>Đóng</button></div></div>;
  if(surface){
    if(phone)return <MaisonPhone {...{board,advisor,voice,close}}/>;
    const initial=surface==='meeting'?'meeting':surface==='document'?(state.managementRoleCard?'chat':'meeting'):
      surface==='objectives'?'settings':surface==='inspection'?'chat':'bi';
    return <Device key={surface} {...{phone,initial,board,advisor,people,select,ready,close,restart}} speak={id=>{setSpeaker(id);}}/>;
  }
  return <>
    {state.meetingInvite&&state.floor===executiveFloor&&!state.observation&&!active&&!surface&&
      <section className="ma-invite" aria-labelledby="t2-invite-title">
        <b id="t2-invite-title">{en?'Meeting room · Floor 2':'Phòng họp tầng 2'}</b>
        <button aria-label={en?'Close':'Đóng'} onClick={()=>{world.dismissMeetingInvite();focusCanvas()}}>×</button>
        <button onClick={()=>world.setManagementSurface('phone')}>{en?'Invite by phone':'Mời qua điện thoại'}</button>
        <button onClick={quickCallMeeting}>{en?'Invite department leads':'Mời đại diện các bộ phận'}</button>
        <button onClick={()=>{world.dismissMeetingInvite();world.interact('mg-room')}}>{en?'Take the chair':'Ngồi ghế chủ trì'}</button>
      </section>}
    <aside className="ma-hud gm-dock" data-meeting={m?.state} data-seats={m?.seats.length} aria-label={en?'Director':'Điều hành'}>
      <WordNotice/>
      {preview===undefined&&<details className="gm-more" onKeyDown={e=>{
        if(e.key==='Escape'){e.currentTarget.open=false;e.stopPropagation();focusCanvas()}
      }}>
        <summary>{en?'Reports':'Báo cáo'}</summary>
        <section>
          <ExpansionDesk world={world} minute={s.minute}/>
          {!hidden&&!surface&&<ExecutiveEvents data={estate} world={world}/>}
          <button onClick={()=>world.setManagementSurface('inspection')}>{en?'Operations':'Điều phối'}</button>
          <button onClick={()=>world.setManagementSurface('laptop')}>{en?'Reports & filters':'Báo cáo & bộ lọc'}</button>
        </section>
      </details>}
      {!surface&&!command&&preview===undefined&&<div className="an-call-team">
        {!active?<button data-quick-meeting onClick={quickCallMeeting}>{en?'Call meeting':'Gọi họp nhanh'}</button>:<>
          {!state.executiveSeated?<button onClick={()=>world.guideMeeting()}>{en?'Chair':'Chủ tọa'} · {ready.size}/{m?.seats.length}</button>:
            <details><summary>{en?'Briefing':'Giao ban'} · {ready.size}/{m?.seats.length}</summary>
              {m?.seats.map(id=><button key={id} disabled={!ready.has(id)} onClick={()=>{
                board.start();setSpeaker(id);advisor.submit('Báo cáo tiến độ và đề xuất công việc hôm nay',[id],false);
                commandOpen(true);
              }}>{nameOf(id)} · {ready.has(id)?(en?'Report':'Báo cáo'):(en?'On the way':'Đang tới')}</button>)}
              <button onClick={()=>commandOpen(true)}>{tr('Ra lệnh')}</button>
            </details>}
          <button onClick={()=>board.end()}>{en?'End':'Kết thúc'}<span className="gm-call-long">{en?' meeting':' họp'}</span></button>
        </>}
      </div>}
      {!surface&&call?.state==='ringing'&&<div role="status">
        <button onClick={()=>world.setManagementSurface('phone')}>{en?'Incoming call':'Cuộc gọi đến'} · {nameOf(call.caller)}</button>
        <button onClick={()=>board.hangup('declined')}>{en?'Decline':'Từ chối'}</button>
      </div>}
      <div className="site-time"><button aria-label={tr(s.business.paused?'Tiếp tục':'Tạm dừng')} onClick={()=>{s.business.paused=!s.business.paused;board.saveBusiness();}}>{s.business.paused?'▶':'Ⅱ'}</button><time>{time(world.readPreview()??shown)}</time>
        <input aria-label={en?'Hotel time':'Giờ khách sạn'} type="range" min={0} max={1439} value={world.readPreview()??shown}
          onChange={e=>{world.seekScene();setTarget(undefined);seek(e.currentTarget.valueAsNumber)}} onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerUp={e=>commit(e.currentTarget.valueAsNumber)} onPointerCancel={()=>seek(undefined)}
          onKeyUp={e=>commit(e.currentTarget.valueAsNumber)} onBlur={e=>{if(drag!==undefined)commit(e.currentTarget.valueAsNumber)}}/>
        <SpeedDrop rate={rate} select={speed}/></div>
      {preview!==undefined?<div className="ma-past"><button onClick={()=>review(undefined)}>Trở lại {time(s.minute)}</button>
        <details><summary>Lịch sử đến {time(preview)} · Chỉ đọc</summary>
        {history?<><p>Đã giữ {history.balance.held.toLocaleString('vi-VN')} ₫ · Đã chi {history.balance.spent.toLocaleString('vi-VN')} ₫</p>
          <p>Nhiệm vụ đang xử lý {history.active} · Hoàn tất {history.finished} · Sự cố mở {history.open}</p></>:<p>Chưa có dữ liệu ở mốc này.</p>}
        {s.business.events.filter(e=>e.at<=preview&&e.action!=='OPS').slice(-12).map(e=><p key={e.id}>{time(e.at)} · {e.detail}</p>)}{s.messages.filter(e=>e.minute<=preview).slice(-25).map(e=><p key={e.id}>{time(e.minute)} · {nameOf(e.from)} · {e.body}</p>)}</details></div>:
      <div>
        {!command&&<ArrivalActivity world={world} view={state.observation}/>}
        <button aria-label={tr("Ra lệnh")} aria-expanded={command} onClick={()=>command?dismiss():commandOpen(true)}><Mic size={17}/> {selected?'Nói chuyện · ':''}{tr("Ra lệnh")}</button>
        {!state.observation&&<>
        <button aria-label={tr("Điện thoại")} onClick={()=>world.setManagementSurface('phone')}><Smartphone size={17}/> P</button>
        <button aria-label={en?'Bag':'Túi đồ'} aria-expanded={bag} onClick={()=>pack(!bag)}><BriefcaseBusiness size={18}/></button>
        {bag&&<button onClick={()=>world.setManagementSurface('phone')}>{tr('Điện thoại')}</button>}
        {state.executiveSeatId==='GM'&&<button data-mg-cinematic onClick={()=>world.present(0)}>{en?'Present':'Trình diễn'}</button>}
        </>}
        {command&&<form className="ma-commands" aria-label="Liên lạc nội bộ" onKeyDown={e=>{
          if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();}
        }} onSubmit={e=>{e.preventDefault();sendCommand(typed);}}>
          <button type="button" style={{float:'right'}} onClick={dismiss}>Đóng</button>
          <b>{recipientName||(board.canDiscuss?'Phòng họp':'Điều phối qua thư ký')}</b>
          {selected&&<button type="button" data-switch-line onClick={()=>{resetCommand();redirect(!secretary);}}>{secretary?'Về nhân viên':board.canDiscuss?'Phòng họp':'Thư ký'}</button>}
          <p>{board.canDiscuss?'Mic nghe đến khi tắt.':'Mic nghe một lượt.'} Trình duyệt có thể nhận dạng trực tuyến. Chỉ bật khi đồng ý.</p>
          <button type="button" aria-label="Mic tiếng Việt" aria-pressed={voice.listening} onClick={voice.mic}>{voice.listening?<Mic/>:<MicOff/>} {tr(voice.listening?'Tắt mic':'Bật mic')}</button>
          <button type="button" aria-pressed={!voice.mute} onClick={voice.toggle}>{voice.mute?'Bật giọng đọc':'Tắt giọng đọc'}</button>
          {voice.hasRemote&&<label style={{display:'block'}}><input type="checkbox" checked={voice.remote} onChange={e=>voice.allowRemote(e.target.checked)}/> Cho phép trình duyệt đọc lời thoại bằng giọng Việt trực tuyến</label>}
          {voice.turn&&<button type="button" onClick={voice.stop}>Ngắt lời</button>}
          <p role="status">{voice.audible?'Đang trả lời…':voice.notice||'Nhập chữ hoặc nói yêu cầu'}</p>
          <div className="ma-suggest">{(recipient?['Xin chào','Báo cáo tiến độ',...(employee(recipient)?['Báo lại sáng mai','Mời trưởng phòng lên họp']:[])]:['Gọi thư ký','Mời các trưởng bộ phận lên họp']).map(line=>
            <button key={line} type="button" onClick={()=>type(line)}>{line}</button>)}
            {['Gửi báo cáo qua email','Nhắc việc qua email'].map(line=>
              <button key={line} type="button" onClick={()=>sendCommand(line)}>{line}</button>)}</div>
          <div className="ma-compose"><input aria-label="Nội dung lệnh" maxLength={500} value={typed} placeholder={recipient?'Bạn đang làm gì?':'Nhập yêu cầu…'} onChange={e=>type(e.target.value)}/>
          <button disabled={!typed.trim()}>Gửi</button></div>
          {question&&<p className="ma-question">{question}</p>}
          <div aria-live="polite">{advisor.error||feedback}</div>
        </form>}
        {!board.saved&&<small role="alert">Chưa lưu được thay đổi.</small>}
      </div>}
    <Observation {...{world,state,board,focusCanvas,setSeason}} disabled={command||preview!==undefined}/>
    </aside>
    <div className="mg-mobile">{(['w','a','s','d'] as const).map((key,i)=><button key={key}
      onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);world.keys.add(key);}}
      onPointerUp={()=>world.keys.delete(key)} onLostPointerCapture={()=>world.keys.delete(key)}>{['↑','←','↓','→'][i]}</button>)}</div>
  </>;
}

