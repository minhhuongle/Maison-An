import {useState} from 'react';
import {agent} from './registry';
import {advance,controlTask,ledger,refreshProposal,resolveIncident,schedule,sign,type Business,type Proposal} from './businessEngine';
import {aggregate,capacity,DAY,description,iso,million,number,period,periods,previousPeriod,today,vnd,when} from './businessHistory';

interface Props {business:Business;save:()=>void;mode:'bi'|'finance'|'execution'}
type Act=(command:()=>void)=>void;
function download(file:string,body:string){
  const blob=new Blob(['\uFEFFMaison An · Aurelia Group · Aurelia Grand Saigon\nDữ liệu minh họa · VND · Asia/Ho_Chi_Minh\n\n',body],{type:'text/plain;charset=utf-8'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download='Maison-An-'+file+'.txt';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
const status={
  DRAFT:'Bản thảo',REVIEWED:'Đã rà soát',PENDING_APPROVAL:'Đang chờ ký',APPROVED:'Đã duyệt',REJECTED:'Đã bác bỏ',
  EXECUTING:'Đang triển khai',COMPLETED:'Hoàn tất',PARTIAL_FAILED:'Hoàn thành một phần',FAILED:'Không hoàn tất',SUPERSEDED:'Đã thay thế',
  queued:'Đã xếp hàng',running:'Đang làm',completed:'Đã nghiệm thu',failed:'Cần xử lý',cancelled:'Đã hủy'
};
function History({b}:{b:Business}){
  const [label,choose]=useState('Quý trước');
  const p=period(b.now,label),prior=previousPeriod(p);
  const current=aggregate(b.history,p,b.now),old=aggregate(b.history,prior,b.now);
  const rows=[
    ['Doanh thu phòng',million(current.room),million(old.room)],['Ẩm thực ngoài trà',million(current.fb),million(old.fb)],
    ['Trà chiều',million(current.tea),million(old.tea)],['Tổng thu',million(current.revenue),million(old.revenue)],
    ['Quỹ đã bán',current.sold+'/'+current.available,old.sold+'/'+old.available],
    ['Công suất (%)',number(current.occupancy),number(old.occupancy)],
    ['ADR (₫)',number(current.adr),number(old.adr)],['RevPAR (₫)',number(current.revpar),number(old.revpar)],
    ['Lãi góp',million(current.contribution),million(old.contribution)],['Lợi nhuận',million(current.profit),million(old.profit)],
    ['Phí kênh',million(current.fees),million(old.fees)],['Lương',million(current.wages),million(old.wages)],
    ['Giờ công',number(current.hours),number(old.hours)],['Hủy phòng',number(current.cancelled),number(old.cancelled)],
    ['Khách ngoài',number(current.outside),number(old.outside)],['Chi nhiệm vụ',million(current.spend),million(old.spend)],
    ['ROI (%)',number(current.roi===null?null:current.roi*100),number(old.roi===null?null:old.roi*100)],
    ['CSAT (%) · lượt',number(current.csat)+' · '+current.replies,number(old.csat)+' · '+old.replies]
  ];
  const source='Sổ ngày chốt · v'+b.version+' · '+when(b.now)+'\n'+description(p)+' · '+current.coverage+' ngày\n'+description(prior)+' · '+old.coverage+' ngày';
  const file=[source,'Mã phiên '+b.sessionId,...rows.map(([name,actual,prev])=>name+' | '+(current.days?actual:'—')+' | '+(old.days?prev:'—')),
    ...b.proposals.map(plan=>plan.id+' · '+plan.title+' · '+plan.forecast+' · '+status[plan.status]),
    ...b.events.map(ev=>[ev.id,when(ev.at),ev.reference,ev.action,ev.detail].join(' | '))].join('\n');
  return <section className="lx-stack">
    <label>Đối chiếu sổ ngày<select aria-label="Kỳ lịch sử" value={label} onChange={e=>choose(e.target.value)}>
      {periods.map(v=><option key={v}>{v}</option>)}
    </select></label>
    <p>{source}</p>
    <small>Không gồm ngày cuối trong ngoặc. Dấu — biểu thị chưa đủ dữ liệu. ROI chỉ đo ước tính đóng góp tăng thêm của tác vụ đã thực hiện.</small>
    {!current.days?<p>Chưa có số đã chốt cho kỳ này.</p>:<table data-v5-history><thead><tr><th>Chỉ số</th><th>Đã chốt</th><th>Đối chiếu</th></tr></thead>
      <tbody>{rows.map(([name,a,c])=><tr key={name}><th>{name}</th><td>{a}</td><td>{old.days?c:'—'}</td></tr>)}</tbody></table>}
    {current.days>0&&<details className="lx-sheet"><summary>Doanh thu hằng ngày</summary>
      {b.history.filter(d=>d.day>=p.start&&d.day<p.end).map(d=><div key={d.day}>
        <small>{iso(d.day)} · {d.event} · {million(d.room+d.fb+d.tea)}</small>
        <progress aria-label={iso(d.day)} value={d.room+d.fb+d.tea} max={Math.max(1,current.revenue/current.days*2)}/>
      </div>)}</details>}
    <button data-v5-export onClick={()=>download('BI-'+iso(p.start),file)}>Tải báo cáo và nhật ký</button>
    {!!b.proposals.length&&<section className="lx-sheet"><strong>Mục tiêu và kết quả</strong>
      {b.proposals.slice().reverse().map(item=><details key={item.id}><summary>{item.title} v{item.version} · {status[item.status]}</summary>
        <p>{item.forecast}</p><small>{item.assumptions}</small>
        {b.tasks.filter(t=>t.proposal===item.id&&t.depends.length>0).map(t=><p key={t.id}>{t.title} · {status[t.status]} · chi {vnd(t.spent)}</p>)}
      </details>)}</section>}
  </section>;
}
function ProposalCard({b,p,act}:{b:Business;p:Proposal;act:Act}){
  const [open,review]=useState(false),[reason,note]=useState('');
  const gap=p.budget-ledger(b).available;
  const jobs=b.tasks.filter(t=>t.proposal===p.id);
  return <section className="lx-sheet lx-stack" data-v5-proposal={p.status}>
    <small>{status[p.status]} · {agent(p.owner)?.title} · {when(p.created)}</small>
    <strong>{p.title} v{p.version} · {million(p.budget)}</strong>
    <p>{p.forecast}</p><p>{p.objection}</p>
    {p.replaces&&<small>Thay {p.replaces}</small>}
    <small>{p.assumptions}</small>
    {p.status==='PENDING_APPROVAL'&&<>
      {gap>0&&<p role="alert">Thiếu {vnd(gap)}. Hãy yêu cầu giảm ngân sách.</p>}
      {p.basis!==b.version?<button data-v5-refresh onClick={()=>act(()=>refreshProposal(b,p))}>Dữ liệu đã đổi · Tính lại</button>:
        <button data-v5-review aria-expanded={open} onClick={()=>review(!open)}>Xem phân công và quyết định</button>}
      {open&&p.basis===b.version&&<>
        {p.jobs.map((job,i)=><div key={job.title}><strong>{job.title} · {vnd(job.budget)}</strong>
          <small>{job.owner} → {job.reviewer} · Hạn sau {i+3} giờ · {job.criterion}</small><p>{job.body}</p></div>)}
        <label>Lý do của GM<input name="businessReason" value={reason} maxLength={160} onChange={e=>note(e.target.value)}/></label>
        <div className="lx-row">
          <button className="lx-primary" data-v5-sign disabled={!reason.trim()||gap>0} onClick={()=>act(()=>sign(b,p.id,true,reason))}>Ký v{p.version}</button>
          <button data-v5-reject disabled={!reason.trim()} onClick={()=>act(()=>sign(b,p.id,false,reason))}>Bác bỏ</button>
        </div>
      </>}
    </>}
    {p.decision&&<p>GM · {p.decision}</p>}
    {jobs.map(t=>{
      const a=b.artifacts.find(x=>x.id===t.result);
      return <section key={t.id} data-v5-task={t.status}>
        <strong>{t.title} · {status[t.status]}</strong>
        <small>{t.owner} → {t.reviewer} · {when(t.due)} · {vnd(t.spent)} / {vnd(t.budget)}</small>
        {t.error&&<p>{t.error}</p>}
        {t.status==='failed'&&t.attempts<3&&<button onClick={()=>act(()=>controlTask(b,t.id,true))}>Thử lại</button>}
        {['queued','running','failed'].includes(t.status)&&<button onClick={()=>act(()=>controlTask(b,t.id,false))}>Hủy và hoàn phần giữ</button>}
        {a&&<details data-v5-artifact><summary>Xem kết quả</summary><p>{a.body}</p>
          <small>{a.source} · {when(a.generatedAt)}</small>
          <button onClick={()=>download(a.id,[a.id,a.source,a.owner,when(a.generatedAt),a.title,a.body].join('\n'))}>Tải tệp</button></details>}
      </section>;
    })}
    <details><summary>Dấu vết phê duyệt</summary>
      <small>{p.request} · {p.meeting} · {p.id}</small>
      {b.events.filter(e=>e.reference===p.id||jobs.some(t=>t.id===e.reference)).map(e=><p key={e.id}>{when(e.at)} · {e.action} · {e.detail}</p>)}
    </details>
  </section>;
}
function Clock({b,act}:{b:Business;act:Act}){
  const [target,setTarget]=useState('');
  const end=today(b.now)*DAY+(Math.floor(b.now%DAY/480)+1)*480;
  return <section className="lx-stack lx-sheet">
    <strong>{when(b.now)} · giờ Việt Nam</strong>
    <div className="lx-row">
      <button onClick={()=>act(()=>{b.paused=!b.paused;})}>{b.paused?'Tiếp tục':'Tạm dừng'}</button>
      <button disabled={b.paused} onClick={()=>act(()=>advance(b,end-b.now))}>Cuối ca</button>
      <button data-v5-day disabled={b.paused} onClick={()=>act(()=>advance(b,DAY))}>Qua ngày</button>
    </div>
    <details><summary>Đi tới một mốc</summary>
      <input aria-label="Thời gian đích" type="datetime-local" value={target} onChange={e=>setTarget(e.target.value)}/>
      <button disabled={!target||b.paused} onClick={()=>act(()=>advance(b,Date.parse(target+'Z')/60000-b.now))}>Tua đồng hồ nghiệp vụ</button>
    </details>
    {b.incidents.filter(t=>t.status==='open').map(i=><div key={i.id}>
      <strong>{i.title} · {i.owner}</strong>
      <small>{when(i.deadline)} · Nếu bỏ qua, {i.consequence.toLowerCase()}</small>
      <div className="lx-row"><button onClick={()=>act(()=>resolveIncident(b,i.id,true))}>{i.choice}</button>
        <button onClick={()=>act(()=>resolveIncident(b,i.id,false))}>Bỏ qua</button></div>
    </div>)}
  </section>;
}
export function BusinessPanel({business:b,save,mode}:Props){
  const [error,show]=useState('');
  const act:Act=command=>{
    try{command();show('');save();}catch(e){show(e instanceof Error?e.message:'Chưa thể cập nhật phiên.');}
  };
  const k=ledger(b),s=capacity(b.service);
  return <section className="lx-stack" data-v5={mode}>
    {error&&<p role="alert">{error}</p>}
    {mode!=='finance'&&<Clock b={b} act={act}/>}
    <div className="lx-sheet">
      <strong>Hạn mức {million(k.limit)} · còn {million(k.available)}</strong>
      <small>Giữ cho nhiệm vụ {million(k.held)} · Đã chi {million(k.spent)}</small>
      <p>Trần gói có hồ {s.pool} · Chỉ trà {s.teaOnly}</p>
      <details><summary>Điều chỉnh lịch phục vụ</summary>
        <form className="lx-stack" key={b.version} onSubmit={e=>{
          e.preventDefault();const f=new FormData(e.currentTarget);
          act(()=>schedule(b,{...b.service,external:Number(f.get('external')),lifeguard:f.has('lifeguard')}));
        }}>
          <label>Suất trà khách ngoài trên {b.service.tea}<input type="number" min={0} max={b.service.tea} required name="external" defaultValue={b.service.external}/></label>
          <label>Ca cứu hộ hợp lệ<input type="checkbox" name="lifeguard" defaultChecked={b.service.lifeguard}/></label>
          <button>Cập nhật lịch</button>
        </form>
      </details>
    </div>
    {mode==='bi'?<History b={b}/>:<>
      {!b.proposals.length&&<p>Chưa có kế hoạch. Hãy đề nghị ngân sách, sự kiện hoặc phương án vận hành trong cuộc họp.</p>}
      {b.proposals.slice().reverse().map(p=><ProposalCard key={p.id} b={b} p={p} act={act}/>)}
    </>}
  </section>;
}
