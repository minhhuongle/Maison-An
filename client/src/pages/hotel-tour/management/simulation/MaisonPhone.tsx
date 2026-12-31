import {WordNotice} from '../../commerce/Director';
import {TourMusicButton} from '../../music/TourMusic';
import {useEffect,useRef,useState} from 'react';
import {CallScreen} from './CallScreen';
import {BatteryFull,ChevronLeft,ContactRound,Home,MessageCircle,Mic,MicOff,Phone,Send,Signal,X} from 'lucide-react';
import {groupName,time} from './workspace';
import {lookup,person,duty} from './staffDirectory';
import type {AgentId} from './scenarios';
import type {useBoardroomSpeech} from './useBoardroomSpeech';
import type {AppProps} from './WorkspaceApps';
import './phone.css';

type Screen='home'|'list'|'chat'|'contacts'|'calls'|'calendar'|'call';
type Props=Pick<AppProps,'board'|'advisor'>&{close:()=>void;voice:ReturnType<typeof useBoardroomSpeech>};
const labels={home:'Aurelia Grand Saigon',list:'Zalo nội bộ',chat:'Tin nhắn',contacts:'Danh bạ',calls:'Điện thoại',calendar:'Lịch họp',call:'Cuộc gọi'};
const names=(ids:AgentId[])=>ids.length>5?groupName:ids.map(i=>person(i)?.name).join(', ')||groupName;
export function MaisonPhone({board,advisor,voice,close}:Props){
  const [screen,go]=useState<Screen>(board.call?'call':'home'),[ids,select]=useState<AgentId[]>(board.call?.participants??[]);
  const [search,find]=useState(''),[text,edit]=useState(''),[note,notify]=useState('');
  const wrap=useRef<HTMLDivElement>(null),bottom=useRef<HTMLDivElement>(null),touch=useRef(0);
  const {messages,minute,calls}=board.data,call=board.call;
  const key=(ids.length?[...ids].sort().join(','):'all');
  const rows=messages.filter(m=>(m.thread===key||key==='all'&&m.reference===groupName)&&
    (m.from==='A02'||person(m.from))&&(m.phone||m.reference===groupName||key!=='all'));
  const previous=useRef(call?.id);
  useEffect(()=>{
    if(!voice.transcript)return;
    if(call?.state==='active'&&screen==='call')advisor.submit(voice.transcript,call.participants,true);
    else if(!call&&screen==='chat')edit(old=>[old,voice.transcript].filter(Boolean).join(' '));
    voice.edit('');
  },[voice.transcript]);
  useEffect(()=>{
    if(call?.state==='ringing')go('call');
    if(!call&&previous.current){
      const last=calls.find(x=>x.id===previous.current);
      advisor.cancel();voice.cancelMic();voice.stop();
      go('calls');notify(last?.reason==='busy'?'Máy bận. Bạn có thể nhắn lại.':last?.reason==='offline'?'Ngoài ca. Nhắn lại hoặc gọi nhóm trực.':'Đã kết thúc cuộc gọi');
    }
    previous.current=call?.id;
  },[call?.id]);
  const last=rows.at(-1);
  const unread=messages.filter(m=>!m.read&&(m.reference===groupName||person(m.from)&&m.thread!=='all')).length;
  const home=()=>{voice.cancelMic();voice.stop();go('home');find('');notify('');};
  const back=()=>{voice.cancelMic();if(screen==='home')close();else if(screen==='chat')go('list');else home();};
  function chat(to:AgentId[]){select(to);go('chat');edit('');notify('');advisor.setError('');}
  function dial(to:AgentId[]){
    if(call){notify('Đang bận cuộc gọi khác.');return;}
    voice.cancelMic();voice.stop();advisor.cancel();board.dial(to);select(to);go('call');notify('');
  }
  useEffect(()=>{
    const box=wrap.current!,viewport=window.visualViewport;
    function resize(){
      const w=viewport?.width??innerWidth,h=viewport?.height??innerHeight;
      box.style.height=h+'px';box.style.top=(viewport?.offsetTop??0)+'px';
      box.style.setProperty('--scale',String(Math.min(1,(w-12)/428,(h-12)/926)));
    }
    resize();box.focus();
    window.addEventListener('resize',resize);viewport?.addEventListener('resize',resize);viewport?.addEventListener('scroll',resize);
    return()=>{window.removeEventListener('resize',resize);viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',resize);};
  },[]);
  useEffect(()=>{
    if(screen!=='chat')return;
    bottom.current?.scrollIntoView({block:'end'});
    const unseen=rows.filter(r=>!r.read);
    if(unseen.length)board.readThread(unseen.map(r=>r.id));
  },[last?.id,screen,key]);
  return <div className="ma-screen" ref={wrap} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Aurelia Grand Saigon Phone"
    onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')back();}} onPointerDown={e=>{if(e.target===e.currentTarget)close();}}>
    <section data-device="phone" data-page={screen}>
      <header><b>{time(minute)}</b><TourMusicButton/><Signal size={18}/><BatteryFull/><button aria-label="Cất điện thoại" onClick={close}><X/></button></header>
      {call&&screen!=='call'&&<button className="ma-resume" onClick={()=>go('call')}>Tiếp tục cuộc gọi · {names(call.participants)}</button>}
      {screen==='call'&&call?<CallScreen {...{board,call,voice}} send={msg=>advisor.submit(msg,call.participants,true)}
        end={()=>board.hangup(call.state==='ringing'?'declined':'ended')}/>:screen==='home'?<main><h2>{time(minute)}</h2><p>Aurelia Grand Saigon</p>
        <WordNotice/>
        <div className="ma-apps"><button onClick={()=>go('list')}><MessageCircle/>Zalo{unread>0&&<sup>{unread}</sup>}</button>
        <button onClick={()=>go('calendar')}>◷ Lịch họp</button>
        <button aria-label="Danh bạ" onClick={()=>go('contacts')}><ContactRound/>Danh bạ</button></div>
        <footer><button onClick={()=>go('calls')}><Phone/>Điện thoại</button>
        <button onClick={()=>go('list')}><MessageCircle/>Tin nhắn</button></footer></main>:
        <><strong><button aria-label="Quay lại" onClick={back}><ChevronLeft/></button>
        <span>{screen==='chat'?names(ids):labels[screen]}</span>
        {screen==='chat'&&!call&&<button aria-label="Gọi" onClick={()=>dial(ids)}><Phone/></button>}</strong>
        {screen==='contacts'&&<><input type="search" placeholder="Tìm tên hoặc chức vụ" value={search} onChange={e=>find(e.target.value)}/>
          {ids.length>0&&<strong><button onClick={()=>chat(ids)}>Nhắn cho {ids.length} người</button><button onClick={()=>dial(ids)}>Gọi nhóm</button><button onClick={()=>select([])}>Bỏ chọn</button></strong>}</>}
        <article>
        {screen==='calendar'&&<>
          <button onClick={()=>chat([])}>Mời họp qua Nhân viên Aurelia</button>
          {board.live&&<button onClick={()=>board.end(true)}>Hủy cuộc họp</button>}
          {!board.data.meetings.length&&<p>Chưa có lịch. Chọn nhóm và nhắn “Đi họp nhé”.</p>}
          {board.data.meetings.slice().reverse().map(m=><p key={m.id}>{time(m.start)} · Tầng 2 · {m.end?'Đã đóng':names(m.participants)}</p>)}
        </>}
        {screen==='contacts'&&!call&&lookup(search).map(p=><div className="ma-line" key={p.id}>
          <input type="checkbox" aria-label={'Chọn '+p.name} checked={ids.includes(p.id)} onChange={()=>select(ids.includes(p.id)?ids.filter(i=>i!==p.id):[...ids,p.id])}/>
          <button onClick={()=>chat([p.id])}>{p.name}<small>{p.title} · {duty(p.id,minute)?.task}</small></button>
          <button aria-label={'Gọi '+p.name} onClick={()=>dial([p.id])}><Phone/></button></div>)}
        {screen==='calls'&&<><button onClick={()=>{select([]);go('contacts');}}>Mở danh bạ</button>
          {[...calls].reverse().map(c=><div className="ma-line" key={c.id}><button onClick={()=>dial(c.participants)}>{names(c.participants)} · {c.reason?({busy:'Bận',declined:'Từ chối',failed:'Gián đoạn',offline:'Ngoài ca',missed:'Nhỡ',ended:'Đã kết thúc'})[c.reason]:'Gọi lại'}</button>
           {!call&&<button onClick={()=>chat(c.participants)}>Nhắn tin</button>}</div>)}</>}
        {screen==='list'&&<>
          <button onClick={()=>{select([]);go('contacts');}}>＋ Hội thoại mới</button>
          {['all',...new Set([...messages].reverse().map(r=>r.thread).filter(t=>t.split(',').every(i=>person(i as AgentId))))].map(t=>{
            const to=t==='all'?[]:t.split(',') as AgentId[],r=[...messages].reverse().find(m=>t==='all'?m.reference===groupName:m.thread===t);
            return <button key={t} className="ma-line" onClick={()=>chat(to)}><i>{names(to)[0]}</i><span>{names(to)}<small>{r?.body??'Bắt đầu trao đổi'}</small></span>{r&&time(r.minute)}</button>;
          })}</>}
        {screen==='chat'&&<>{rows.slice(-90).map(m=><p key={m.id} data-mine={m.from==='A02'}>
          {m.from!=='A02'&&<b>{person(m.from)?.name} · {person(m.from)?.title}</b>}{m.body.replace(/\bA\d\d\b/g,id=>person(id as AgentId)?.title??'Đội ngũ')}
          <small>{time(m.minute)} {m.from==='A02'?'· Đã nhận':''}</small></p>)}{advisor.pending&&<small>Đang gõ…</small>}<div ref={bottom}/></>}
        </article>
        {voice.notice&&screen==='chat'&&<small role="status">{voice.notice}</small>}
        {(note||advisor.error)&&<small role="status">{note||advisor.error}</small>}
        {screen==='chat'&&<form onSubmit={e=>{e.preventDefault();if(text.trim()&&advisor.submit(text,ids,true))edit('');}}>
          <button type="button" aria-label="Đọc chính tả bằng dịch vụ trình duyệt" title="Nhận dạng có thể dùng dịch vụ trực tuyến của trình duyệt" onClick={voice.mic}>{voice.listening?<Mic/>:<MicOff/>}</button>
          <input value={text} onChange={e=>edit(e.target.value)} placeholder="Tin nhắn" onKeyDown={e=>{if(e.nativeEvent.isComposing&&e.key==='Enter')e.preventDefault();}}/>
          <button aria-label="Gửi" disabled={!text.trim()}><Send/></button></form>}</>}
      <nav onTouchStart={e=>touch.current=e.touches[0].clientY} onTouchEnd={e=>{if(touch.current-e.changedTouches[0].clientY>48)close();}}>
        <button aria-label="Trở về" onClick={back}><ChevronLeft/></button><button aria-label="Home" onClick={home}><Home/></button></nav>
    </section>
  </div>;
}
