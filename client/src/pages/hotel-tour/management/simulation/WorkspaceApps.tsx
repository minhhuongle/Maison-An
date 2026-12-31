import {useRef,useState, type FormEvent} from 'react';
import {BusinessPanel} from './BusinessApps';
import {ledger} from './business';
import {ArrowUpRight,Check,Send,Undo2} from 'lucide-react';
import type {AgentId} from './scenarios';
import {registry} from './registry';
import {normalize,discountPreview} from './reasoning';
import {fmt,metrics,economics} from './operations';
import {address,contacts,decisionLabels,greeting,groupName,nameOf,profile,time,Workspace,type Profile} from './workspace';
import {canConnect,type useAdvisor} from './useAdvisor';

export type App='chat'|'contacts'|'calls'|'mail'|'bi'|'finance'|'meeting'|'settings'|'execution';
function useComposition(){
  const active=useRef(false);
  return {active,events:{
    onCompositionStart:()=>{active.current=true;},onCompositionEnd:()=>{active.current=false;},
    onKeyDown:(e:React.KeyboardEvent)=>{
      if(active.current||e.nativeEvent.isComposing||e.keyCode===229){
        e.stopPropagation();
        if(e.key==='Enter'&&!e.nativeEvent.isComposing)e.preventDefault();
      }
    }
  }};
}
export type AppProps={
  board:Workspace;advisor:ReturnType<typeof useAdvisor>;go:(app:App)=>void;people:AgentId[];
  select:(ids:AgentId[])=>void;ready:ReadonlySet<string>;speak:(id:AgentId)=>void;
};
export function ProfileForm({initial,save}:{initial?:Profile;save:(p:Profile)=>void}){
  const ime=useComposition();
  const [name,setName]=useState(initial?.name??''),[honor,setHonor]=useState(initial?.honorific??'Bạn');
  const [custom,setCustom]=useState(initial!==undefined&&!['Anh','Chị','Bạn'].includes(initial.honorific));
  const [error,setError]=useState('');
  return <form className="lx-stack" data-profile {...ime.events} onSubmit={e=>{
    e.preventDefault();if(ime.active.current)return;
    try{save(profile(name,honor));setError('');}catch{setError('Vui lòng nhập tên và xưng hô bằng chữ hoặc số.');}
  }}>
    <label>Tên hiển thị<input autoFocus name="player" placeholder="Ví dụ Minh" autoComplete="off" maxLength={40} required value={name} onChange={e=>setName(e.target.value)}/></label>
    <label>Cách xưng hô<select name="honorific" value={custom?'':honor} onChange={e=>{setCustom(!e.target.value);setHonor(e.target.value);}}>
      {['Anh','Chị','Bạn'].map(h=><option key={h}>{h}</option>)}<option value="">Tự chọn</option>
    </select></label>
    {custom&&<input aria-label="Xưng hô riêng" required maxLength={18} value={honor} onChange={e=>setHonor(e.target.value)}/>}
    {error&&<small role="alert">{error}</small>}
    <button className="lx-primary" type="submit">{initial?'Lưu hồ sơ':'Vào sa bàn'} <ArrowUpRight size={16}/></button>
  </form>;
}
export function Composer({advisor,people=[],compact=false}:{advisor:AppProps['advisor'];people?:AgentId[];compact?:boolean}){
  const [text,setText]=useState('');
  const ime=useComposition(),input=useRef<HTMLInputElement>(null);
  const [suggest,show]=useState(!compact&&!people.length);
  const [sent,mark]=useState(false);
  const prompts=advisor.discuss?['Tổng kết quý vừa rồi','Đề xuất thu hút khách cuối tuần mà vẫn giữ giá','Chi phí bộ phận nào cần kiểm tra?']:
    ['Mời CFO và Marketing bàn doanh thu thấp','Mời trưởng các bộ phận họp sau 10 phút'];
  function send(event:FormEvent){
    event.preventDefault();if(ime.active.current||!text.trim())return;
    if(advisor.submit(text,people)){setText('');mark(true);show(false);}
  }
  return <form className="lx-compose" {...ime.events} onSubmit={send}>
    <div className="lx-row">
      <input ref={input} name="command" aria-label="Yêu cầu điều hành" autoComplete="off" maxLength={500} value={text} placeholder={compact?'Gửi lời mời hoặc hỏi trong cuộc họp…':'Nhập yêu cầu điều hành…'} onChange={e=>{mark(false);setText(e.target.value);}}/>
      <button type="submit" className="lx-primary" disabled={!text.trim()} aria-label="Gửi yêu cầu"><Send size={16}/></button>
    </div>
    {advisor.pending&&<button type="button" role="status" onClick={advisor.cancel}>Đang hỏi {advisor.pending} · Dừng</button>}
    {advisor.retryable&&<button type="button" onClick={advisor.retry}>Thử lại nhận định</button>}
    {sent&&!compact&&!advisor.pending&&!advisor.error&&<small role="status">Đã gửi trong phiên</small>}
    {suggest&&!text&&!people.length&&<div className="lx-row"><button type="button" onClick={()=>show(false)}>Ẩn gợi ý</button>
      {prompts.map(v=><button key={v} type="button" onClick={()=>{setText(v);input.current?.focus();}}>{v}</button>)}</div>}
  </form>;
}
function Decision({board,advisor}:Pick<AppProps,'board'|'advisor'>){
  const [note,setNote]=useState('');
  const item=board.pending;
  if(!item)return null;
  function decide(yes:boolean){
    if(!item)return;
    try{advisor.cancel();board.decide(item.id,yes,note);advisor.setError('');setNote('');}
    catch{advisor.setError('Hãy nhập lý do ngắn, không dùng thông tin nhạy cảm.');}
  }
  return <section className="lx-sheet lx-stack" data-proposal={item.change.kind}>
    <small>Chờ GM ký · {nameOf(item.owner)}</small><strong>{item.change.title}</strong>
    <p>{item.change.preview}</p>
    <input aria-label="Lý do quyết định" name="note" maxLength={180} value={note} placeholder="Lý do quyết định" onChange={e=>setNote(e.target.value)}/>
    <div className="lx-row"><button data-sign className="lx-primary" onClick={()=>decide(true)}><Check size={14}/> Duyệt</button>
    <button data-reject onClick={()=>decide(false)}>Bác bỏ</button></div>
  </section>;
}
function DecisionLog({board,meeting}:{board:Workspace;meeting?:string}){
  const rows=board.data.decisions.filter(d=>!meeting||d.meeting===meeting);
  return <>{rows.slice().reverse().map(item=><section key={item.id} className="lx-sheet" data-decision={item.status}>
    <small>{decisionLabels[item.status]} · {item.owner} {item.at?time(item.at):''}</small>
    <p>{item.change.title} · {item.note??item.change.preview}</p>
    {item.status==='approved'&&item.before?.version===board.data.ops.version-1&&
      <button onClick={()=>board.undo(item.id)}><Undo2 size={14}/> Hoàn tác quyết định</button>}
  </section>)}</>;
}
function Feed({board,rows,speak}:Pick<AppProps,'board'|'speak'>&{rows:Workspace['data']['messages']}){
  return <>{rows.length===0&&<p>Chưa có trao đổi trong mục này.</p>}
    {rows.slice().reverse().map(e=><article key={e.id} className="lx-sheet" data-author={e.from}>
      <small>{e.thread.startsWith('staff/')&&e.from!=='A02'?e.reference:nameOf(e.from)} · {time(e.minute)} · {e.source} · v{e.version}</small>
      <p>{e.from!=='A02'&&greeting(board.data.profile!)}{e.body}</p>
      {e.from!=='A02'&&<details><summary>{e.reference}</summary>
        <p>{board.data.routes.find(r=>r.id===e.request)?.reason}</p>
        <button onClick={()=>{board.open(e.id);speak(e.from);}}>Đưa lên màn hình họp</button>
      </details>}
    </article>)}</>;
}
export function Chat(p:AppProps){
  const {board,people,advisor}=p;
  const [query,setQuery]=useState('');
  const thread=[...people].sort().join(',');
  const rows=board.data.messages.filter(e=>e.thread===(thread||'all')&&
    normalize(e.body+' '+nameOf(e.from)).includes(normalize(query)));
  return <div className="lx-stack">
    <div className="lx-row"><button onClick={()=>p.go('contacts')}>{people.length?people.map(nameOf).join(', '):groupName}</button>
      {!!people.length&&<button onClick={()=>p.select([])}>{groupName}</button>}</div>
    <Composer key={thread} {...{advisor,people}}/>
    {board.live&&<button onClick={()=>p.go('meeting')}>Xem tình trạng tham dự · {p.ready.size}/{board.live.seats.length}</button>}
    {board.data.business.proposals.length>0&&<button onClick={()=>p.go('execution')}>Mở kế hoạch và nhiệm vụ</button>}
    <Decision key={board.pending?.id} {...p}/>
    <input placeholder="Tìm lịch sử" aria-label="Tìm lịch sử" value={query} onChange={e=>setQuery(e.target.value)}/>
    <Feed {...p} rows={rows}/>
  </div>;
}
export function Contacts({board,people,go,select,ready,advisor}:AppProps){
  const [q,search]=useState('');
  const list=contacts(q,normalize);
  return <div className="lx-stack">
    <input aria-label="Tìm liên hệ" placeholder="Tên, mã hoặc bộ phận" value={q} onChange={e=>search(e.target.value)}/>
    {normalize(groupName).includes(normalize(q))&&<button onClick={()=>{select([]);go('chat');}}>{groupName}</button>}
    <div className="lx-row"><button disabled={!people.length} onClick={()=>go('chat')}>Nhắn ({people.length})</button>
      <button disabled={!people.length||!!board.call} onClick={()=>{board.dial(people);go('calls');}}>Gọi</button>
      <button disabled={!people.length} onClick={()=>{board.invite(people);go('meeting');}}>Mời họp</button>
      <button onClick={()=>select([])}>Bỏ chọn</button></div>
    {!list.length&&<small>Không tìm thấy liên hệ.</small>}
    {list.map(item=><button className="lx-contact" key={item.id} data-contact={item.id} disabled={item.id==='A02'} aria-pressed={people.includes(item.id)}
      onClick={()=>select(people.includes(item.id)?people.filter(id=>id!==item.id):[...people,item.id])}>
      <b>{item.id}</b><span>{item.name[0]}<small>{item.department[0]} · {advisor.pending===item.id?'Đang trả lời':board.status(item.id,ready)}</small></span>
      {people.includes(item.id)&&<Check size={16}/>}
    </button>)}
  </div>;
}
export function Calls(p:AppProps){
  const {board,people,go,advisor}=p;
  const call=board.call;
  return <div className="lx-stack">
    <strong>Cuộc gọi · Văn bản</strong>
    {!call?<div className="lx-row"><button onClick={()=>go('contacts')}>Chọn liên hệ</button>
      <button disabled={!people.length} onClick={()=>board.dial(people)}>Gọi {people.join(', ')}</button></div>:
      <><p role="status">{call.state==='active'?'Đang trao đổi':'Đang kết nối'} · {call.participants.map(nameOf).join(', ')}</p>
      <div className="lx-row"><button onClick={()=>{advisor.cancel();board.hangup();}}>Kết thúc cuộc gọi</button>
      <button onClick={()=>{board.invite(call.participants);board.hangup();go('meeting');}}>Mời lên tầng 2</button></div>
      {call.state==='active'&&<Composer advisor={advisor} people={call.participants}/>}</>}
    {board.data.calls.slice().reverse().map(c=><section key={c.id}><small>{c.state==='ended'?'Đã kết thúc':'Bản ghi'} · {c.participants.join(', ')}</small>
      <Feed {...p} rows={board.data.messages.filter(e=>e.call===c.id)}/></section>)}
  </div>;
}
import {Director} from '../../commerce/Director';
export function Mail(p:AppProps){
  const {board,go}=p,s=board.data;
  const selected=s.messages.find(e=>e.id===s.opened);
  const [opened,show]=useState(false);
  if(opened&&selected)return <div className="lx-stack"><div className="lx-row"><button onClick={()=>show(false)}>← Hộp thư</button>
    {selected.meeting&&<button onClick={()=>go('meeting')}>Xem cuộc họp</button>}{!selected.thread.startsWith('staff/')&&<button onClick={()=>{p.select([selected.from]);go('chat');}}>Trả lời</button>}</div>
    <Feed {...p} rows={s.messages.filter(row=>row.request===selected.request)}/><Decision {...p}/></div>;
  return <div className="lx-stack"><strong>Hộp thư · {board.unread} tin nhắn chưa đọc</strong><Director mail/>
    {s.messages.filter(e=>e.from!=='A02').reverse().map(e=><button data-mail={e.from} className="lx-mail" key={e.id} onClick={()=>{board.open(e.id);show(true);}}>
      <small>{e.read?'Đã đọc':'● Mới'} · {time(e.minute)} · {e.thread.startsWith('staff/')?e.reference:nameOf(e.from)}</small>
      <span>{greeting(s.profile!)}{e.body.slice(0,90)}</span></button>)}
  </div>;
}
import {CorporateGroup,WorkReport} from './WorkReport';
import {InventoryReport} from './InventoryReport';
export function Reports({board,go}:AppProps){
  const [days,set]=useState(7),ops=board.data.ops,k=metrics(ops,days);
  const prior=board.data.decisions.slice().reverse().find(item=>item.status==='approved')?.before;
  const old=prior&&metrics(prior,days);
  const rows=[['revenue','Doanh thu phòng','triệu ₫'],['occupancy','Công suất','%'],['adr','ADR','triệu ₫'],['revpar','RevPAR','triệu ₫']] as const;
  return <div className="lx-stack"><Director/><strong>Kế hoạch và diễn tập nền · Không cộng vào sổ khách</strong><CorporateGroup board={board}/><WorkReport board={board} allowReview/><InventoryReport board={board}/><details><summary>Điều phối trong ca · {board.data.shift.journal.length} sự kiện</summary>
    {board.data.shift.stays.filter(r=>r.status==='waiting').map(r=>{
      const b=board.data.business,version=b.version;
      const available=r.substitute&&b.service.rooms>0&&board.data.shift.policy===r.policy&&!board.data.shift.stays.some(other=>other.room==='406');
      return <section key={r.id} className="lx-sheet">
        <strong>Chờ Giám đốc · Phòng 405 chưa đạt</strong>
        <p>{r.id} · Giữ chặn phòng 405. {available?'Đổi sang phòng 406 cùng tầng sẽ dùng một phòng trống. Không phát sinh phí.':'Chưa có phòng thay thế hợp lệ. Lễ tân tiếp tục theo dõi.'}</p>
        {available&&<button disabled={board.blocked} onClick={()=>board.changeRoom(r.id,version)}>Duyệt chuyển sang phòng 406</button>}
      </section>;
    })}
    {board.data.shift.reports.slice().reverse().map(r=><details key={r.day}><summary>Nhật ký ca · {new Date(r.day*86400000).toISOString().slice(0,10)}</summary><p style={{whiteSpace:'pre-wrap'}}>{r.text}</p></details>)}
    {board.data.shift.journal.slice().reverse().map(e=><p key={e.id}>{time(e.at)} · {nameOf(e.actor)} → {nameOf(e.to)} · {e.area} · {e.note}</p>)}
  </details><div className="lx-row"><strong>BI · {address(board.data.profile!)}</strong>
    <select aria-label="Kỳ báo cáo" value={days} onChange={e=>set(+e.target.value)}>{[1,7,30].map(n=><option key={n} value={n}>{n} ngày</option>)}</select></div>
    <p>Ước tính theo nhịp bán hiện tại · {ops.sold}/{ops.rooms} phòng mỗi đêm. Thanh vàng thể hiện phiên đang áp dụng{old?', thanh xám là trước quyết định gần nhất':''}.</p>
    {rows.map(([key,label,unit])=>{
      const value=k[key],before=old?.[key],max=key==='occupancy'?100:Math.max(0.001,value??0,before??0);
      return <div className="lx-sheet" data-metric={key} key={key}><small>{label} · {unit}</small><strong>{fmt(value)}</strong>
        {value!==null&&<progress value={value} max={max} aria-label={label}/>}
        {before!=null&&<><progress className="prior" aria-label={label+' trước duyệt'} value={before} max={max}/><small>Trước duyệt · {fmt(before)}</small></>}
      </div>;
    })}
    <button className="lx-primary" onClick={()=>{board.report(days);go('mail');}}>Gửi dự phóng vào hộp thư</button>
    <BusinessPanel business={board.data.business} mode="bi" save={()=>board.saveBusiness()}/>
  </div>;
}
export function Finance(p:AppProps){
  const {board,advisor}=p,ops=board.data.ops;
  const [percent,set]=useState('10');
  const eco=economics(ops,7);
  function preview(e:FormEvent){
    e.preventDefault();try{board.draft(discountPreview(ops,Number(percent)));advisor.setError('');}
    catch{advisor.setError('Kiểm tra mức giảm và dữ liệu giá phòng.');}
  }
  return <div className="lx-stack">
    <strong>Tài chính · triệu ₫</strong>
    <table><tbody>{[['Giá phòng / đêm',fmt(ops.rate)],['Giảm giá hiện tại',fmt(ops.discount)+'%'],['Ngân sách còn lại',fmt(ledger(board.data.business).available/1e6)],['Lãi góp dự phóng 7 ngày',fmt(eco.contribution)],['Hòa vốn 7 ngày',fmt(eco.breakEven)+' đêm']].map(([a,b])=><tr key={a}><th>{a}</th><td>{b}</td></tr>)}</tbody></table>
    <BusinessPanel business={board.data.business} mode="finance" save={()=>board.saveBusiness()}/>
    <form className="lx-row" onSubmit={preview}><label>Thử giảm (%)<input required type="number" min={0} max={70} step=".1" value={percent} onChange={e=>set(e.target.value)}/></label>
      <button type="submit" data-preview>Xem tác động</button></form>
    <Decision key={board.pending?.id} {...p}/><DecisionLog board={board}/>
  </div>;
}
export function Execution({board}:AppProps){
  return <BusinessPanel business={board.data.business} mode="execution" save={()=>board.saveBusiness()}/>;
}
export function Minutes(p:AppProps){
  const {board,advisor,go,ready}=p,s=board.data;
  const [selected,choose]=useState(s.messages.find(row=>row.id===s.opened)?.meeting);
  const m=s.meetings.find(item=>item.id===selected)??board.meeting;
  const live=m&&m===board.live;
  const [full,expand]=useState(false);
  const report=m?board.minutes(m.id)[full?'full':'summary']:'';
  function download(){
    const href=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');link.href=href;link.download='Bien-ban-Aurelia-'+m?.start+'.txt';link.click();
    setTimeout(()=>URL.revokeObjectURL(href),1500);
  }
  return <div className="lx-stack">
    <div className="lx-row"><button onClick={()=>go('contacts')}>{live?'Thêm người':'Mời họp'}</button>
    {live&&<>{m.state!=='active'&&board.canDiscuss&&<button className="lx-primary" data-start onClick={()=>board.start()}>Khai mạc</button>}
      <button onClick={()=>{advisor.cancel();board.end(m.state!=='active');}}>{m.state==='active'?'Kết thúc họp':'Hủy triệu tập'}</button></>}</div>
    {!m?<p>Chưa có cuộc họp. Chọn liên hệ hoặc nhập yêu cầu mời họp.</p>:
    <><select aria-label="Biên bản" value={m.id} onChange={e=>choose(e.target.value)}>
      {s.meetings.map((item,i)=><option key={item.id} value={item.id}>Cuộc họp {i+1} · {time(item.start)} · {({requested:'Đã mời',preparing:'Đang chuẩn bị',active:'Đang họp',ended:'Kết thúc',cancelled:'Đã hủy'})[item.state]}</option>)}</select>
      <p>{greeting(s.profile!)}{m.seats.length}/12 ghế · {m.remote.length} từ xa</p>
      <div className="lx-row">{m.participants.map(id=><button key={id} data-speaker={id} disabled={!live||!board.canDiscuss||!(ready.has(id)||m.remote.includes(id))} onClick={()=>{p.speak(id);if(live)advisor.submit('Báo cáo tình hình hiện tại',[id]);}}>
        {nameOf(id)} · {m.seats.includes(id)?'H'+(m.seats.indexOf(id)+1):'Từ xa'}{live?' · '+board.status(id,ready):''}</button>)}</div></>}
    {live&&board.canDiscuss?<Composer advisor={advisor}/>:<small>Trao đổi tại phòng họp tầng 2 khi có đại diện tham dự.</small>}
    <button onClick={()=>go('execution')}>Kế hoạch và tiến độ</button>
    {m&&<><div className="lx-row"><button onClick={()=>expand(!full)}>{full?'Tóm tắt':'Bản đầy đủ'}</button>
      <button onClick={download}>Tải biên bản</button>
      {board.pending&&<button onClick={()=>go('finance')}>Xem quyết định chờ ký</button>}</div>
      <div style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{report}</div></>}
    {m&&<><DecisionLog board={board} meeting={m.id}/><Feed {...p} rows={s.messages.filter(e=>e.meeting===m.id)}/></>}
  </div>;
}
export function Settings({board,advisor,restart}:{board:Workspace;advisor:AppProps['advisor'];restart:()=>void}){
  const [confirm,setConfirm]=useState(false),[updated,setUpdated]=useState(false);
  return <div className="lx-stack">
    <strong>Phiên sa bàn · {board.data.id.slice(5,13)}</strong>
    <small>Chuyển sang Khách trong Chế độ trải nghiệm để dùng cùng sổ. Phiên mới có sổ riêng.</small>
    <strong>Trợ lý điều hành</strong>
    <p>{canConnect?'Qwen3 4B · máy cục bộ':'Bản tĩnh · phân tích bằng quy tắc'}</p>
    {canConnect&&<button disabled={advisor.status==='testing'} data-ai onClick={()=>advisor.status==='ready'?advisor.disconnect():void advisor.connect()}>
      {advisor.status==='ready'?'Ngắt kết nối':advisor.status==='testing'?'Đang kiểm tra…':advisor.status==='failed'?'Chưa kết nối được · Thử lại':'Kết nối Qwen'}</button>}
    <label>Số nhận định AI tối đa mỗi lượt<select value={board.data.maxVoices} onChange={e=>{board.data.maxVoices=Number(e.target.value);board.persist();}}>
      {[1,2,3].map(v=><option key={v}>{v}</option>)}</select></label>
    <label>Phản biện giữa hai người được nêu tên trong cuộc họp
      <select value={board.data.challengeTurns??1} onChange={e=>{board.data.challengeTurns=Number(e.target.value);board.persist();}}>
        <option value="1">Một lượt</option><option value="2">Hai lượt đối chiếu</option>
      </select>
    </label>
    <small>72 vai trò · {registry.filter(r=>r.model).length} vai trò có thể bổ sung nhận định từ mô hình. Chỉ dùng nội dung giả lập.</small>
    <ProfileForm initial={board.data.profile} save={p=>{board.setProfile(p.name,p.honorific);setUpdated(true);}}/>
    {updated&&board.saved&&<p role="status">Đã cập nhật hồ sơ điều hành.</p>}
    <button data-export onClick={()=>{
      const url=URL.createObjectURL(new Blob([JSON.stringify({software:'Aurelia Grand Saigon',group:'Aurelia Group',property:'Aurelia Grand Saigon',...board.data},null,2)],{type:'application/json'}));
      const download=document.createElement('a');download.href=url;download.download='maison-an-'+board.data.id+'.json';download.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }}>Tải hồ sơ phiên</button>
    {confirm?<div className="lx-row"><button data-confirm-reset onClick={restart}>Lưu phiên này và bắt đầu lại</button><button onClick={()=>setConfirm(false)}>Giữ phiên</button></div>:
      <button data-new-session onClick={()=>setConfirm(true)}>Phiên mới</button>}
  </div>;
}

