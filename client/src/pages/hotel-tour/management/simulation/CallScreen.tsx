import {useEffect,useState} from 'react';
import {Captions, Keyboard, Mic, MicOff, Phone, PhoneOff, Volume2, VolumeX} from 'lucide-react';
import {groupName, type Call, type Workspace} from './workspace';
import {person} from './staffDirectory';
import type {useBoardroomSpeech} from './useBoardroomSpeech';

export function CallScreen({board,call,voice,send,end}:{
 board:Workspace;call:Call;voice:ReturnType<typeof useBoardroomSpeech>;
 send:(text:string)=>boolean;end:()=>void;
}){
 const [now,clock]=useState(Date.now),[captions,show]=useState(true),[typing,type]=useState(false),[draft,set]=useState('');
 const active=call.state==='active',incoming=call.state==='ringing';
 const who=person(call.receiver??call.participants[0]);
 const title=!call.participants.length?groupName:call.participants.map(id=>person(id)?.name).join(', ');
 const seconds=Math.max(0,Math.floor((now-(call.connectedAt??now))/1000));
 const subtitle=board.data.messages.slice().reverse().find(x=>x.thread===call.id&&x.from!=='A02');
 useEffect(()=>{
  if(!active)return;
  const id=setInterval(()=>clock(Date.now()),1000);
  return()=>clearInterval(id);
 },[active]);
 return <main className="ma-call" data-state={call.state}>
  <div className="ma-portrait">{(who?.name??title).split(' ').map(s=>s[0]).slice(-2).join('')}</div>
  <h3>{title}</h3><span>{call.group?active?'Đại diện · '+who?.name:'Cuộc gọi nhóm':who?.title}</span>
  <time>{active?String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'):incoming?'Cuộc gọi đến':'Đang đổ chuông…'}</time>
  <div className="ma-caption" aria-live="polite">{captions&&active&&subtitle?.body}</div>
  <small role="status">{voice.turn?'Đang trả lời':voice.listening?'Đang nghe':voice.notice}</small>
  {typing&&active&&<form onSubmit={e=>{e.preventDefault();if(draft.trim()&&send(draft))set('');}}>
    <input autoFocus aria-label="Nhập lời trong cuộc gọi" value={draft} onChange={e=>set(e.target.value)}/><button>Gửi</button>
  </form>}
  <footer>
    {active&&<>
     <button title="Nhận dạng bằng dịch vụ của trình duyệt" aria-label={voice.listening?'Tắt mic':'Bật mic'} aria-pressed={voice.listening} onClick={voice.mic}>{voice.listening?<Mic/>:<MicOff/>}</button>
     <button aria-label="Giọng đọc" aria-pressed={!voice.mute} onClick={voice.toggle}>{voice.mute?<VolumeX/>:<Volume2/>}</button>
     <button aria-label="Phụ đề" aria-pressed={captions} onClick={()=>show(!captions)}><Captions/></button>
     <button aria-label="Nhập chữ" aria-pressed={typing} onClick={()=>type(!typing)}><Keyboard/></button>
    </>}
    {incoming&&<button aria-label="Nhận cuộc gọi" onClick={()=>board.connectCall(call.id)}><Phone/></button>}
    <button className="ma-end" aria-label={incoming?'Từ chối':'Kết thúc'} onClick={end}><PhoneOff/></button>
  </footer>
  <small>Mic dùng nhận dạng của trình duyệt, có thể xử lý trực tuyến. Chỉ bật khi đồng ý.</small>
 </main>;
}
