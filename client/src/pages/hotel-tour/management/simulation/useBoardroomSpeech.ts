import {useEffect,useRef,useState} from 'react';
import {STT,type Recognition} from '../../speechRecognition';
import type {Journey} from '../../journey';
import {agent} from './registry';
import {greeting,type Workspace} from './workspace';

type Row=Workspace['data']['messages'][number];
type Id=Row['from'];
const synth=window.speechSynthesis;
const vietnamese=()=>synth?.getVoices().filter(v=>/^vi(-|_|$)/i.test(v.lang))??[];
export function useBoardroomSpeech(board:Workspace,world:Journey,enabled:boolean,speak:(id?:Id)=>void){
  const queue=useRef<Row[]>([]),speaking=useRef(''),timer=useRef<number>(0);
  const muted=useRef(false),[mute,setMute]=useState(false),[notice,note]=useState('');
  const [audible,setAudible]=useState(false);
  const [remote,allow]=useState(false),[hasRemote,available]=useState(false);
  const voicesForTurn=()=>{
    const voices=vietnamese(),local=voices.filter(v=>v.localService);
    return local.length||!remote?local:voices;
  };
  const [turn,display]=useState<Row>(),next=useRef(()=>{});
  const rec=useRef<Recognition|undefined>(undefined),[listening,listen]=useState(false),[transcript,edit]=useState('');
  const last=board.data.messages.at(-1)?.id;
  const cursor=useRef(last),command=useRef('');
  const track=(request:string)=>{command.current=request;};
  const stop=()=>{
    queue.current=[];window.clearTimeout(timer.current);
    if(speaking.current){setAudible(false);speaking.current='';synth?.cancel();speak(undefined);}
    world.speechBubble=undefined;display(undefined);
  };
  function cancelMic(){
    armed.current=false;window.clearTimeout(restart.current);const instance=rec.current;rec.current=undefined;listen(false);
    try{instance?.abort();}catch{/* Already released by the browser. */}
  }
  next.current=()=>{
    if(!enabled||speaking.current||rec.current)return;
    const row=queue.current.shift();
    if(!row)return;
    const body=greeting(board.data.profile!)+row.body;
    const serial=row.id;
    const worker=row.thread.startsWith('staff/')?row.thread.slice(6):undefined;
    speaking.current=serial;speak(worker?undefined:row.from);display(row);
    if(worker||world.executiveReady.has(row.from))world.speechBubble={id:worker??row.from,text:body};
    function finish(){
      if(speaking.current!==serial)return;
      setAudible(false);speaking.current='';window.clearTimeout(timer.current);speak(undefined);
      world.speechBubble=undefined;display(undefined);next.current();if(armed.current&&!speaking.current)restart.current=window.setTimeout(()=>listenAgain.current(),350);
    }
    const fallback=()=>{timer.current=window.setTimeout(finish,Math.min(12500,2800+body.length*32));};
    const vi=voicesForTurn();
    if(muted.current||!vi.length){
      if(!muted.current)note('Máy chưa có giọng Việt. Đang hiển thị lời thoại.');
      fallback();return;
    }
    const utterance=new SpeechSynthesisUtterance(body);
    utterance.lang='vi-VN';utterance.voice=vi[(agent(row.from)?.block??0)%vi.length];
    utterance.onstart=()=>{if(speaking.current===serial)setAudible(true);};
    utterance.onend=finish;utterance.onerror=()=>{if(speaking.current===serial){note('Không phát được giọng đọc. Xem bản ghi.');finish();}};
    timer.current=window.setTimeout(()=>{if(speaking.current===serial){synth.cancel();finish();}},Math.max(15000,body.length*165));
    try{synth.speak(utterance);}catch{window.clearTimeout(timer.current);fallback();}
  };
  useEffect(()=>{
    const events=board.data.messages;
    const start=cursor.current?events.findIndex(e=>e.id===cursor.current)+1:0;
    cursor.current=last;
    if(!enabled){stop();cancelMic();edit('');return;}
    const added=events.slice(start);
    if(added.some(e=>e.from==='A02'))stop();
    queue.current.push(...added.filter(e=>(board.call?e.thread===board.call.id:e.request===command.current||
      board.canDiscuss&&e.meeting===board.live?.id&&e.thread==='all'&&!e.phone)&&e.from!=='A02'&&e.source!=='Dự phòng'));
    next.current();
  },[last,enabled,board]);
  useEffect(()=>{
    function voices(){
      const choices=vietnamese(),installed=choices.some(v=>v.localService);
      available(choices.length>0&&!installed);
      if(!muted.current&&installed)note('Đã có giọng đọc tiếng Việt.');
    }
    voices();
    synth?.addEventListener('voiceschanged',voices);
    return()=>{synth?.removeEventListener('voiceschanged',voices);stop();cancelMic();};
  },[world]);
  const armed=useRef(false),retries=useRef(0),restart=useRef(0);
  const listenAgain=useRef<()=>void>(()=>{});
  // Creating a meeting can be the result of a spoken command. Keep the reply.
  useEffect(()=>{cancelMic();stop();edit('');note('');return ()=>{cancelMic();stop();};},[board.call?.id]);
  listenAgain.current=()=>{
    if(!armed.current||!enabled||!STT||rec.current||speaking.current)return;
    try{
      const r=new STT();rec.current=r;
      r.lang='vi-VN';r.interimResults=false;r.continuous=false;
      note('Đang mở micro…');listen(true);
      r.onstart=()=>{if(rec.current===r)note('Đang nghe tiếng Việt…');};
      r.onspeechend=()=>{if(rec.current===r)note('Đang xử lý…');};
      let received=false;
      r.onresult=e=>{
        if(rec.current!==r||received||!armed.current)return;
        const text=Array.from(e.results).filter(item=>item.isFinal).map(item=>item[0].transcript).join(' ').trim();
        if(!text)return;
        received=true;retries.current=0;edit(text);
        if(!board.call&&!board.canDiscuss){cancelMic();note('Đã nhận lời nói.');}else note('Đang xử lý…');
      };
      r.onerror=e=>{
        if(rec.current!==r)return;
        cancelMic();note(e.error.includes('not-allowed')?'Micro bị từ chối. Kiểm tra quyền của trang hoặc nhập chữ.':
          e.error==='network'?'Dịch vụ nhận dạng không kết nối được. Hãy nhập chữ.':
          e.error==='audio-capture'?'Không tìm thấy micro khả dụng. Hãy nhập chữ.':'Không nhận được âm thanh. Thử lại hoặc nhập chữ.');
      };
      r.onend=()=>{
        if(rec.current!==r)return;
        rec.current=undefined;
        if(!received&&++retries.current>1){cancelMic();note('Không có đầu vào. Hãy bật lại hoặc nhập chữ.');return;}
        next.current();
        restart.current=window.setTimeout(()=>listenAgain.current(),650);
      };
      r.start();
    }catch{cancelMic();note('Không mở được micro. Bạn có thể gõ lệnh.');}
  };
  function mic(){
    if(!enabled)return;
    if(armed.current){cancelMic();note('Đã tắt mic');return;}
    stop();
    if(!STT){note('Trình duyệt chưa hỗ trợ nhận dạng. Hãy nhập chữ.');return;}
    armed.current=true;retries.current=0;listenAgain.current();
  }
  function toggle(){
    stop();muted.current=!muted.current;setMute(muted.current);
    note(muted.current?'Đã tắt giọng đọc.':voicesForTurn().length?'Giọng Việt đã bật.':'Chưa có giọng tiếng Việt. Dùng bản ghi.');
  }
  function allowRemote(on:boolean){
    stop();allow(on);note(on?'Đã cho phép đọc trực tuyến trong phiên này.':'Chỉ dùng giọng cài trên máy.');
  }
  return {audible,turn,mute,toggle,stop,mic,listening,notice,transcript,edit,cancelMic,track,remote,hasRemote,allowRemote};
}

