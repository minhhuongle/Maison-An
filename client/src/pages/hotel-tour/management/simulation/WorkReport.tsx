import {useState} from 'react';
import {acceptNight,canReviewNight,employee,workforce,hhmm,plans,ratio,type Job} from './officeWork';
import {iso,today} from './businessHistory';
import {nameOf,type Workspace} from './workspace';
import {groupReview,signGroup,submitGroup} from './groupRequest';
import './observation.css';

export const statusText={assigned:'Chờ nhận',active:'Đang xử lý',consult:'Trao đổi',review:'Chờ nghiệm thu',waiting:'Tạm giữ',done:'Đã nghiệm thu'};
export function CorporateGroup({board}:{board:Workspace}){
  const {business,pa01,shift}=board.data;
  const [count,change]=useState(String(shift.work?.partySize??''));
  const [message,notify]=useState('');
  const w=shift.work;
  if(!w)return null;
  const version=w.editions?.length??0,edition=w.editions?.at(-1);
  const review=groupReview(business,pa01,w);
  const stale=!!edition&&JSON.stringify(review)!==JSON.stringify(edition.review);
  function update(sign:boolean){
    if(!w||board.blocked)return;
    const ok=sign?signGroup(business,pa01,w,'A02',version):submitGroup(business,pa01,w,'A02',Number(count),version);
    if(ok)board.persist();
    notify(!ok||board.blocked?'Chưa lưu. Kiểm tra số khách, phiên bản và các điều kiện còn thiếu.':
      sign?'Đã duyệt báo giá. Chưa ghi doanh thu hoặc giữ phòng.':'Đã chuyển số khách cho Kinh doanh.');
  }
  return <details className="oa-report"><summary>Đoàn doanh nghiệp · {edition?.signed?'Đã duyệt báo giá':version?'Bản '+version:'Chờ số khách'}</summary>
    <p>Giả định một đêm, hai người một phòng, một suất tiệc mỗi người. Dùng giá phòng bình quân trong ngày hoặc giá cơ sở khi chưa bán phòng.</p>
    {!edition?.signed&&<div><label>Số khách đã xác nhận <input type="number" min={1} max={999} value={count} onChange={e=>change(e.target.value)}/></label>
      <button disabled={!count} onClick={()=>update(false)}>Lập bản đối chiếu</button></div>}
    {(edition?.signed?edition.review:review).map(a=><p key={a.by}>
      <b>{nameOf(a.by)} · {a.item}</b> · {a.result}{a.state==='blocked'&&' · Chưa đạt'}
    </p>)}
    {stale&&!edition?.signed&&<p>Dữ kiện đã đổi. Vui lòng lập lại bản đối chiếu.</p>}
    {!!edition&&!edition.signed&&<button disabled={stale||Number(count)!==edition.guests||review.some(q=>q.state!=='ready')} onClick={()=>update(true)}>Duyệt báo giá v{version} · {edition.guests} khách</button>}
    {w.editions?.map(v=><p key={v.version}>v{v.version} · {iso(today(v.at))} {hhmm(v.at)} · {v.guests} khách · {v.signed?'GM đã duyệt lúc '+hhmm(v.signed):v===edition?'Chưa ký':'Đã thay thế'}</p>)}
    <div role="status">{message}</div>
  </details>;
}
export function History({task}:{task:Job}){
  return <div className="oa-log"><b>{task.id} · v{task.rev} · {task.source}</b>
    <p>Phụ trách {employee(task.assignee)?.name} · Trưởng phòng {employee(task.leader)?.name}</p>
    <p>{task.reason||statusText[task.status]} · {task.next} · {task.output}</p>
    {task.exchange&&<>
      <p>Chuyển tiếp · {employee(task.exchange.next)?.name}</p>
      {task.exchange.versions.map((v,i)=><p key={i}>Bản {i+1} · {hhmm(v.at)} · {employee(v.by)?.name} · {v.body}</p>)}
    </>}
    {task.evidence?.map(e=><p key={e.id}><time>{hhmm(e.at)}</time> · {e.ref} · {e.outcome}</p>)}
    {task.history.map((e,i)=><p key={i}><time>{iso(today(e.at))} {hhmm(e.at)}</time> <b>{e.who==='A02'?'Giám đốc':employee(e.who)?.name}</b> · {e.text}</p>)}
  </div>;
}
function NightReview({board,task}:{board:Workspace;task:Job}){
  const [proof,setProof]=useState(''),[message,notify]=useState('');
  const [version]=useState(task.rev);
  const review=()=>{
    const work=board.data.shift.work;
    if(!work||board.blocked||!acceptNight(work,task.id,version,'A02',proof)){
      notify('Hồ sơ đã thay đổi. Vui lòng kiểm tra lại trước khi duyệt.');return;
    }
    board.persist();
  };
  return <div>
    <label>Kết quả bàn giao ca tối
      <textarea value={proof} maxLength={240} placeholder="Ghi bằng chứng đã đối chiếu" onChange={e=>setProof(e.target.value)}/>
    </label>
    <button disabled={board.blocked||proof.trim().length<12} onClick={review}>Xác nhận nghiệm thu ca tối</button>
    <p role="status">{message}</p>
  </div>;
}
export function WorkReport({board,allowReview=false}:{board:Workspace;allowReview?:boolean}){
  const work=board.data.shift.work;
  const [date,choose]=useState(''),[room,select]=useState(''),[filter,set]=useState('');
  if(!work)return null;
  const now=work.cursor,saved=work.days.find(s=>String(s.day)===date);
  const at=saved?.at??now,day=today(at);
  const all=saved?.rows??work.tasks.filter(t=>!t.delivered||today(t.delivered)===day);
  const rows=all.filter(t=>!room||t.unit===room);
  const done=rows.filter(t=>t.status==='done').length;
  const late=(t:Job)=>at>t.due&&!t.delivered;
  const overdue=rows.filter(late).length;
  const carried=rows.filter(t=>t.day<day).length;
  const missing=rows.filter(t=>!t.submitted||today(t.submitted)!==day);
  const night=work.tasks.filter(t=>(!room||t.unit===room)&&t.history.some(e=>e.step==='night-review'&&
    e.at>=day*1440+1020&&e.at<(day+1)*1440+540));
  return <section className="oa-report">
    <h3>Báo cáo công việc · 17:00</h3>
    <div><select aria-label="Kỳ báo cáo" value={date} onChange={e=>choose(e.target.value)}>
      <option value="">Trực tiếp · {iso(today(now))} {hhmm(now)}</option>
      {work.days.slice().reverse().map(s=><option value={s.day} key={s.day}>{iso(s.day)} · 17:00</option>)}
    </select>
    <select aria-label="Bộ phận báo cáo" value={room} onChange={e=>select(e.target.value)}>
      <option value="">Tất cả bộ phận</option>{plans.map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select>
    <select aria-label="Lọc báo cáo" value={filter} onChange={e=>set(e.target.value)}>
      <option value="">Mọi trạng thái</option><option value="open">Tồn</option><option value="late">Trễ hạn</option><option value="missing">Chưa báo cáo</option>
      {Object.entries(statusText).map(([key,text])=><option key={key} value={key}>{text}</option>)}
    </select></div>
    <p>{carried} tồn đầu · {rows.length-carried} mới · {done} đã nghiệm thu · {rows.length-done} còn lại · {overdue} quá hạn</p>
    <p>{at%1440>=1005?'Thiếu báo cáo cá nhân · '+missing.length:'Bắt đầu nhận báo cáo cá nhân lúc 16:45'} · Điều phối theo quy tắc</p>
    {plans.map(([id,name])=>{
      const unit=rows.filter(t=>t.unit===id);
      const shown=unit.filter(t=>!filter||t.status===filter||filter==='late'&&late(t)||filter==='open'&&!t.delivered||filter==='missing'&&missing.includes(t));
      if(!shown.length)return null;
      return <article key={id}><b>{name} · {workforce.find(p=>p.id===id+'-4')?.name} · {unit.filter(t=>!!t.delivered).length}/{unit.length}</b>
        {shown.map(t=><details key={t.id}><summary>{employee(t.assignee)?.name} · {t.title} · {ratio(t)}% · {statusText[t.status]} · {hhmm(t.due)} {late(t)?'· Quá hạn':''}</summary>
          <p>{day-t.day} ngày tồn · {t.submitted?'Nộp lúc '+hhmm(t.submitted):'Chưa nộp'}</p>
          {allowReview&&!saved&&board.followOfficeJob&&<button data-follow-job={t.id} onClick={()=>board.followOfficeJob?.(t.id)}>Theo việc</button>}
          <History task={t}/>
          {allowReview&&!saved&&canReviewNight(t,now)&&<NightReview key={t.rev} board={board} task={t}/>}
        </details>)}
      </article>;
    })}
    {night.length>0&&<details><summary>Nhật ký sau chốt 17:00 · {night.length} việc đã nghiệm thu</summary>
      <p>Tổng trong bản chốt vẫn giữ nguyên. Các việc này đã được xử lý trước ca sáng.</p>
      {night.map(t=><article key={t.id}><b>{t.title}</b><History task={t}/></article>)}
    </details>}
    <details><summary>Ca trực dịch vụ · đối chiếu lúc {hhmm(at)}</summary>
      {work.posts?.filter(check=>today(check.start)===day&&check.start<=at).map(post=><article key={post.id}>
        <b>{nameOf(post.actor)} · {hhmm(post.start)} – {hhmm(post.due)}</b>
        {post.history.filter(e=>e.at<=at).map((e,i)=><p key={i}>{hhmm(e.at)} · {nameOf(e.from)} → {nameOf(e.to)} · {e.note}</p>)}
      </article>)}
    </details>
    {!rows.length&&<p>Chưa có nhiệm vụ cho ca này. Bắt đầu giao việc lúc 09:00.</p>}
  </section>;
}
