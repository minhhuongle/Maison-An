import {useEffect,useRef,useState} from 'react';
import {CalendarClock,Mail,Send,X} from 'lucide-react';
import {counter,download,file,snapshot} from '../../commerce/store';
import {stamp} from '../../commerce/ledger';
import {calendar,emailIntent,emailPattern,reportText,suggestedTime} from './mailDraft';
import './emailDialog.css';

const result:Record<string,string>={
  accepted:'Máy chủ thư đã nhận email. Chưa có xác nhận từ hộp thư đích.',
  failed:'Gửi thất bại. Kiểm tra kết nối và cấu hình SMTP trước khi thử lại.',
  busy:'Đang xử lý hoặc chưa xác định kết quả. Hãy kiểm tra hộp thư trước khi gửi lại.',
  cancelled:'Đã hủy lịch.',queued:'Đã lên lịch',setup:'Máy này chưa bật gửi thư qua SMTP.',
  recipient:'Địa chỉ chưa có trong danh sách người nhận cho phép trên máy này.',
  invalid:'Kiểm tra nội dung và thời gian gửi.',attachment:'Chưa đọc được tệp Word hoặc tệp quá lớn.',
  duplicate:'Yêu cầu này đã được ghi nhận. Kiểm tra trạng thái bên dưới.',
  storage:'Không thể lưu yêu cầu trên máy.',missing:'Không tìm thấy lịch gửi.',
  unknown:'Chưa xác định kết quả. Hãy kiểm tra trạng thái trước khi gửi lại.'
};
async function request(action:string,data:object={}):Promise<{enabled?:boolean;state?:string;error?:string;due?:number}>{
  if(!['127.0.0.1','localhost'].includes(location.hostname))return {enabled:false};
  const response=await fetch('/__maison/mail',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,...data}),signal:AbortSignal.timeout(45000)});
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error();
  return response.json();
}
const key='maison.mail.confirmed.v1';
function recent():string[]{
  try{return JSON.parse(localStorage.getItem(key)||'[]').filter((v:unknown)=>typeof v==='string').slice(0,12);}catch{return [];}
}
function readData(blob:Blob){
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;
    reader.readAsDataURL(blob);
  });
}

export function EmailDialog({text,close}:{text:string;close:()=>void}){
  const reminder=emailIntent(text)==='reminder';
  const [source]=useState(()=>counter.read());
  const ready=source.mail.filter(m=>m.state==='ready'&&m.scope===source.book?.id);
  const [to,address]=useState(text.match(emailPattern)?.[0]||'');
  const [when,schedule]=useState(()=>suggestedTime(text));
  const [body,write]=useState(()=>reminder?text.replace(emailPattern,'').replace(/^(?:hãy\s+)?nhắc(?: việc| tôi)?(?: qua)? (?:e-?mail|mail)\s*:?\s*/i,'').trim():
    source.book?reportText(source.book):'');
  const [attachment,select]=useState(''),[enabled,enable]=useState<boolean>(),[busy,lock]=useState(false);
  const [approved,approve]=useState(false),[done,finish]=useState(false),[note,notify]=useState('');
  const [jobs,show]=useState<Record<string,string>>({});
  const [id]=useState(()=>crypto.randomUUID());
  const dialog=useRef<HTMLDialogElement>(null);
  const subject=reminder?'Aurelia Grand Saigon · Nhắc việc':'Aurelia Grand Saigon · Báo cáo vận hành';
  const selected=ready.find(a=>a.id===attachment);
  const due=when?new Date(when).getTime():undefined;
  const validTime=(!reminder&&!when)||!!due&&due>Date.now();
  const validAddress=!!to&&to.match(emailPattern)?.[0]===to;
  const canSend=validTime&&validAddress&&!!body.trim()&&approved&&!busy&&!done;
  const display=(at:number)=>new Date(at).toLocaleString('vi-VN');
  async function refresh(){
    const updates:Record<string,string>={};
    await Promise.all(recent().map(async job=>{
      const reply=await request('check',{id:job});
      if(reply.state)updates[job]=reply.state+'|'+(reply.due||'');
    }));
    show(updates);
  }
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    void request('status').then(r=>{enable(!!r.enabled);if(r.enabled)void refresh().catch(()=>{});}).catch(()=>enable(false));
    return ()=>el.close();
  },[]);
  async function choose(value:string){
    lock(true);notify('');
    try{
      const report=value?(await snapshot(value))?.book:source.book;
      if(!report)throw Error();
      select(value);write(reportText(report));
    }catch{notify('Không đọc được báo cáo trong phiên này.');}
    finally{lock(false);}
  }
  async function send(){
    if(!canSend||!enabled)return;
    lock(true);notify('');
    try{
      let word;
      if(selected){
        const data=await file(selected.id);
        if(!data||!data.size||data.size>2*1024*1024){notify(result.attachment);return;}
        word={name:selected.name,data:await readData(data)};
      }
      const reply=await request('send',{id,to,body,subject,due,word,approved});
      if(reply.error){notify(result[reply.error]||result.unknown);return;}
      finish(true);
      notify(result[reply.state||'unknown']+(reply.state==='queued'&&due?' · '+display(due):''));
    }catch{notify(result.unknown);}
    finally{
      try{localStorage.setItem(key,JSON.stringify([id,...recent().filter(v=>v!==id)].slice(0,12)));await refresh();}catch{/* storage may be disabled */}
      lock(false);
    }
  }
  async function cancel(job:string){
    lock(true);
    try{const r=await request('cancel',{id:job});notify(result[r.state||'unknown']);await refresh();}
    catch{notify(result.unknown);}
    finally{lock(false);}
  }
  return <dialog className="ma-email" ref={dialog} aria-label="Gửi email" onCancel={e=>{e.preventDefault();if(!busy)close();}}
    onKeyDown={e=>e.stopPropagation()}>
    <header><Mail size={22}/><strong>{reminder?'Nhắc việc qua email':'Gửi báo cáo qua email'}</strong>
      <button type="button" aria-label="Đóng email" disabled={busy} onClick={close}><X size={19}/></button></header>
    <p>{reminder?'Nhắc theo giờ thực của máy.':'Số liệu sa bàn tại thời điểm chọn báo cáo. Không lấy dữ liệu PMS.'}</p>
    <fieldset disabled={busy||done} onChange={()=>approve(false)}>
      <label>Người nhận<input value={to} type="email" autoComplete="off" placeholder="ten@congty.vn" onChange={e=>address(e.target.value.trim())}/></label>
      {to&&!validAddress&&<small>Kiểm tra lại địa chỉ email.</small>}
      {!reminder&&<label>Báo cáo<select value={attachment} onChange={e=>void choose(e.target.value)}>
        <option value="">Tóm tắt phiên hiện tại</option>
        {ready.map(a=><option key={a.id} value={a.id}>Kèm Word · {stamp(a.at)} · v{a.version}</option>)}
      </select></label>}
      {!reminder&&!ready.length&&<small>Tệp Word xuất hiện sau khi chốt báo cáo 17:00 hoặc 23:59 trong sa bàn.</small>}
      {selected&&<button onClick={()=>counter.load(selected)}>Tải để xem · {selected.name}</button>}
      <label>{reminder?'Nội dung nhắc':'Nội dung thư'}<textarea rows={reminder?3:7} maxLength={4000} value={body} onChange={e=>write(e.target.value)}/></label>
      <label>{reminder?'Giờ nhắc':'Giờ gửi · để trống để gửi ngay'} ({Intl.DateTimeFormat().resolvedOptions().timeZone})
        <input type="datetime-local" value={when} onChange={e=>schedule(e.target.value)}/></label>
      {!validTime&&<small>Chọn thời điểm trong tương lai.</small>}
    </fieldset>
    {enabled===undefined?<p>Đang kiểm tra cấu hình gửi thư…</p>:enabled?
      <>{when&&<small>Giữ máy và máy chủ Aurelia Grand Saigon hoạt động. Lịch quá hạn sẽ được xử lý khi khởi động lại.</small>}
      {!done&&<><label className="ma-consent"><input type="checkbox" checked={approved} disabled={busy} onChange={e=>approve(e.target.checked)}/>
        Tôi xác nhận gửi ra ngoài tới {to||'địa chỉ trên'}{selected?', kèm báo cáo Word':''}{due?' lúc '+display(due):' ngay bây giờ'}.</label>
      <button className="ma-send" disabled={!canSend} onClick={()=>void send()}><Send size={15}/>{busy?'Đang xử lý…':when?'Xác nhận hẹn gửi':'Xác nhận gửi email'}</button></>}</>:
      <><p>Chưa kết nối SMTP. Bạn có thể mở ứng dụng email để tự gửi ngay{selected?' và đính kèm tệp Word đã tải':''}. {when?'Ứng dụng email sẽ không tự hẹn giờ.':''}</p>
        <button disabled={!validAddress||!body.trim()} onClick={()=>{location.href='mailto:'+to+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);}}>Mở bản soạn email</button></>}
    {reminder&&<button disabled={!validTime||!body.trim()||busy} onClick={()=>download(new Blob([calendar(id,body,due!)],{type:'text/calendar;charset=utf-8'}),'Maison-An-nhac-viec.ics')}><CalendarClock size={15}/> Tải lịch nhắc (.ics)</button>}
    {note&&<p role="status">{note}</p>}
    {enabled&&<details><summary>Lịch gửi trên trình duyệt này</summary>
      <button disabled={busy} onClick={()=>void refresh().catch(()=>notify(result.unknown))}>Cập nhật trạng thái</button>
      {!Object.keys(jobs).length&&<p>Chưa có lịch gửi gần đây.</p>}
      {Object.entries(jobs).map(([job,value])=>{
        const [status,time]=value.split('|');
        return <p key={job}>{display(+time)} · {result[status]}
          {status==='queued'&&<button disabled={busy} onClick={()=>void cancel(job)}>Hủy lịch</button>}</p>;
      })}</details>}
  </dialog>;
}
