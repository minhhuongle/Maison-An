import {useEffect,useRef,useState} from 'react';
import {agent} from './registry';
import {emailIntent} from './mailDraft';
import type {Workspace} from './workspace';
import type {AgentId} from './scenarios';

const loopback='http://127.0.0.1:4788';
export const canConnect=import.meta.env.DEV&&import.meta.env.MODE!=='showcase'&&['127.0.0.1','localhost'].includes(location.hostname);
export function useAdvisor(board:Workspace,compose:(text:string)=>void){
  const [status,setStatus]=useState<'offline'|'testing'|'ready'|'failed'>('offline');
  const [pending,setPending]=useState<AgentId>();
  const [error,setError]=useState('');
  const controller=useRef<AbortController|null>(null);
  const last=useRef<ReturnType<Workspace['send']>|null>(null);
  const [retryable,setRetryable]=useState(false);
  useEffect(()=>()=>controller.current?.abort(),[]);
  function cancel(){
    controller.current?.abort();controller.current=null;setPending(undefined);setRetryable(false);
    setStatus(v=>v==='testing'?'offline':v);
  }
  const [automatic,auto]=useState(()=>{try{return canConnect&&localStorage.getItem('maison.advisor')!=='off';}catch{return false;}});
  useEffect(()=>{
    if(!canConnect||!automatic||pending||status==='testing'||status==='ready')return;
    const timer=setTimeout(()=>void connect(),status==='offline'?350:30000);
    return()=>clearTimeout(timer);
  },[automatic,pending,status]);
  async function connect(){
    if(canConnect){auto(true);try{localStorage.setItem('maison.advisor','on');}catch{}}
    if(!canConnect)return;
    cancel();setStatus('testing');
    const request=new AbortController();controller.current=request;
    try{
      const reply=await fetch(loopback+'/health',{signal:AbortSignal.any([request.signal,AbortSignal.timeout(12000)]),credentials:'omit',cache:'no-store'});
      const info=await reply.json();
      if(!request.signal.aborted)setStatus(info.ready&&typeof info.model==='string'&&!!info.model?'ready':'failed');
    }catch{if(!request.signal.aborted)setStatus('failed');}
  }
  async function enrich(turn:ReturnType<Workspace['send']>,retry=false){
    if(!canConnect||status!=='ready'||!board.isCurrent(turn))return;
    const route=board.data.routes.at(-1)!;
    if(route.intent==='meet'||route.intent==='end')return;
    const request=new AbortController();controller.current=request;
    if(route.intent==='clarify'&&!route.targets.length){
      setPending('A68');
      try{
        const response=await fetch(loopback+'/route',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
          signal:AbortSignal.any([request.signal,AbortSignal.timeout(68000)]),
          body:JSON.stringify({agentId:'A68',language:'vi',question:turn.question,evidence:'',summary:'Chỉ tra cứu trong phiên giả lập.'})});
        const out=await response.json();
        if(request.signal.aborted)return;
        if(!response.ok||out.agentId!=='A68')throw Error();
        if(!board.routeRead(turn,out.recipient,out.intent))setError('Cần làm rõ bộ phận hoặc kỳ dữ liệu.');
        setPending(undefined);
      }catch{
        if(!request.signal.aborted){setPending(undefined);setError('A68 đang dùng quy tắc dự phòng.');setRetryable(true);}
        return;
      }
    }
    const ids=[...new Set(turn.rows.filter(row=>agent(row.from)?.model).map(row=>row.from))].slice(0,board.data.maxVoices);
    for(const id of ids){
      if(request.signal.aborted||!board.isCurrent(turn))break;
      if(retry&&board.data.messages.some(r=>r.from===id&&r.request===turn.request&&r.source==='Qwen3'))continue;
      setPending(id);
      const evidence=turn.rows.find(row=>row.from===id)!;
      let answer:string|undefined;
      try{
        const result=await fetch(loopback+'/perspective',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
          signal:AbortSignal.any([request.signal,AbortSignal.timeout(68000)]),
          body:JSON.stringify({agentId:id,language:'vi',question:turn.question,
            // Keep audit references on-device. ISO dates can resemble contact numbers.
            evidence:evidence.body.slice(0,650),summary:route.reason.slice(0,320)})});
        if(result.ok){
          const output=await result.json();
          if(output.agentId===id&&typeof output.perspective==='string')answer=output.perspective;
        }
      }catch{/* Preserve the deterministic result. */}
      if(request.signal.aborted||!board.isCurrent(turn))break;
      if(retry&&answer)board.data.messages=board.data.messages.filter(row=>row.request!==turn.request||row.from!==id||row.source!=='Dự phòng');
      board.annotate(turn,id,answer);
    }
    if(!request.signal.aborted){
      setRetryable(board.data.messages.some(row=>row.request===turn.request&&row.source==='Dự phòng'));
      setPending(undefined);
    }
  }
  function submit(text:string,targets:AgentId[]=[],phone=false){
    cancel();setError('');setRetryable(false);
    if(emailIntent(text)){compose(text);return true;}
    try{
      const turn=board.send(text,targets,phone);
      if(!board.saved||board.blocked){setError('Chưa lưu được phiên. Hãy tải bản sao trong Cài đặt.');return true;}
      if(turn.duplicate){setError('Đã gửi lời mời tới các thành viên này.');return true;}
      last.current=turn;void enrich(turn);
      return true;
    }catch(e){setError(e instanceof Error?e.message:'Chưa xử lý được yêu cầu.');return false;}
  }
  function retry(){
    const turn=last.current;
    if(!turn||turn.version!==board.data.ops.version||board.data.routes.at(-1)?.id!==turn.request)return;
    cancel();setError('');setRetryable(false);void enrich(turn,true);
  }
  function disconnect(){auto(false);try{localStorage.setItem('maison.advisor','off');}catch{}cancel();setStatus('offline');setRetryable(false);}
  return {submit,retry,retryable,status,pending,connect,disconnect,cancel,error,setError,discuss:board.canDiscuss};
}

