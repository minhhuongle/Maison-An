import {useEffect,useRef,useState} from 'react';
import {Mic,Send,Square,Volume2} from 'lucide-react';
import {useLandingLanguage} from '../../i18n/LandingLanguageContext';
import {useTourMusicFocus} from './music/TourMusic';
import {STT,type Recognition} from './speechRecognition';
import './guestVoice.css';

type Respond = (question:string)=>string;
export function GuestVoice({respond,disabled=false}:{respond:Respond;disabled?:boolean}){
  const {language}=useLandingLanguage();
  const en=language==='en', lang=en?'en-US':'vi-VN';
  const [draft,edit]=useState(''), [answer,reply]=useState(''), [notice,note]=useState('');
  const [listening,listen]=useState(false), [speaking,speak]=useState(false);
  const microphone=useRef<Recognition|null>(null), voice=useRef<SpeechSynthesisUtterance|null>(null);
  const timeout=useRef<number>(0);
  const current=useRef(respond);
  current.current=respond;
  useTourMusicFocus({mic:listening,tts:speaking});
  const unavailable=en?'Voice input is unavailable. Please type your question.':'Chưa thể dùng mic. Quý khách có thể nhập câu hỏi.';
  const silent=en?'I didn’t catch that. Please try again.':'Em chưa nghe rõ. Quý khách vui lòng nói lại.';
  function stop(){
    window.clearTimeout(timeout.current);
    const r=microphone.current;
    microphone.current=null;
    if(r)r.abort();
    listen(false);
    if(voice.current){
      voice.current=null;
      window.speechSynthesis.cancel();
      speak(false);
    }
  }
  useEffect(()=>{
    const hide=()=>{if(document.hidden)stop();};
    if(disabled)stop();
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('blur',stop);
    return ()=>{
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('blur',stop);
      stop();
    };
  },[disabled,lang]);
  function read(text:string){
    const synth=window.speechSynthesis;
    const local=synth?.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith(language));
    if(!local||!window.SpeechSynthesisUtterance){
      note(en?'No local English voice available.':'Thiết bị chưa có giọng đọc tiếng Việt.');
      return;
    }
    const line=new SpeechSynthesisUtterance(text);
    line.lang=lang;
    line.voice=local;
    voice.current=line;
    line.onstart=()=>{if(voice.current===line)speak(true);};
    line.onend=line.onerror=()=>{if(voice.current===line){voice.current=null;speak(false);}};
    synth.speak(line);
  }
  function ask(text:string,spoken=false){
    stop();
    note('');
    const q=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
      .replace(/[^a-z0-9]+/g,' ').trim();
    if(!q){note(silent);return;}
    const response=current.current(q);
    edit('');
    reply(response);
    if(spoken&&response)read(response);
  }
  function toggle(){
    stop();
    if(listening)return;
    if(!STT){note(unavailable);return;}
    note('');
    try{
      const r=new STT();
      microphone.current=r;
      listen(true);
      r.lang=lang;
      r.interimResults=true;
      r.continuous=false;
      r.onstart=()=>{if(microphone.current===r)edit('');};
      r.onresult=e=>{
        if(microphone.current!==r)return;
        const parts=Array.from(e.results);
        const text=parts.map(p=>p[0].transcript).join(' ').trim().slice(0,240);
        if(parts.every(p=>p.isFinal))ask(text,true);
        else edit(text);
      };
      r.onerror=e=>{
        if(microphone.current!==r)return;
        stop();
        note(e.error==='not-allowed'||e.error==='service-not-allowed'
          ?en?'Allow microphone access or type here.':'Hãy cấp quyền mic hoặc nhập câu hỏi.'
          :e.error==='no-speech'?silent:unavailable);
      };
      r.onend=()=>{if(microphone.current===r){microphone.current=null;stop();note(silent);}};
      timeout.current=window.setTimeout(()=>{stop();note(silent);},20000);
      r.start();
    }catch{stop();note(unavailable);}
  }
  const label=listening?(en?'Stop listening':'Dừng nghe'):(en?'Talk to staff':'Nói với nhân viên');
  const hint=en?'Ask a question…':'Nhập câu hỏi…';
  return <div className="guest-voice" onKeyDown={e=>{if(e.key!=='Escape')e.stopPropagation();}}>
    <div className="guest-voice-row">
      <button type="button" data-guest-mic aria-pressed={listening} title={label} aria-label={label} disabled={disabled} onClick={toggle}>
        {listening?<Square size={15} fill="currentColor"/>:<Mic size={18}/>}
      </button>
      <input aria-label={hint} placeholder={listening?(en?'Listening…':'Đang nghe…'):hint} value={draft}
        disabled={disabled} readOnly={listening} maxLength={240} autoComplete="off" onChange={e=>edit(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!listening&&draft.trim()){e.preventDefault();ask(draft);}}}/>
      {draft||!answer?<button type="button" aria-label={en?'Send':'Gửi'} disabled={disabled||listening||!draft.trim()} onClick={()=>ask(draft)}><Send size={16}/></button>:
        <button type="button" aria-label={speaking?(en?'Stop':'Dừng đọc'):(en?'Read aloud':'Đọc câu trả lời')} disabled={disabled||listening}
          onClick={()=>{stop();if(!speaking)read(answer);}}>{speaking?<Square size={15}/>:<Volume2 size={17}/>}</button>}
    </div>
    <div role="status">{answer&&<div>{answer}</div>}{notice&&<small>{notice}</small>}</div>
  </div>;
}
