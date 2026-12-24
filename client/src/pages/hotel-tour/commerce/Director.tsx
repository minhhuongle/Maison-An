import {useState,useSyncExternalStore} from 'react';
import {FileText,Download} from 'lucide-react';
import {counter,type Attachment} from './store';
import {allocate,day,departments,fmt,hh,iso,methods,money,slotMinute,stamp,sum,type Book,type Row} from './ledger';
import {indicators,totals,type Cut} from './settlement';
import './commerce.css';

export function WordNotice(){
 const {mail,error}=useSyncExternalStore(counter.subscribe,counter.read);
 const latest=mail.find(a=>!a.read&&a.state==='ready');
 return error||mail.some(x=>x.state==='error')?<small role="alert">Kiểm tra mục Báo cáo</small>:latest?
  <small role="status">● Word {hh(latest.at)} · Thư mới</small>:null;
}
const stages={pending:'Đang chờ',generating:'Đang tạo',ready:'Đã đính kèm · Đã kiểm tra',error:'Chưa tạo được Word'};
function Document({a}:{a:Attachment}){
 const [data,set]=useState<Cut>(),[detail,view]=useState(false),[reason,why]=useState('');
 async function open(full:boolean){
  try{const entry=await counter.open(a);set(entry);view(full);}catch(e){counter.fail(e);}
 }
 const early=a.at%1440===1020;
 return <section className="ma-doc" data-attachment={a.id} data-status={a.state}>
  <small>{!a.read&&'● Mới · '}{early?'Thư ký':'Hệ thống'} · {stamp(a.at)} · v{a.version}</small>
  <strong><FileText size={15}/> {a.name}</strong>
  <span>{stages[a.state]} {a.size>0&&'· '+fmt(a.size)+' byte'}</span>
  {a.error&&<p role="alert">{a.error}</p>}
  <div className="lx-row">
  {a.state==='ready'&&<button className="lx-primary" data-word={hh(a.at)} onClick={()=>counter.load(a)}><Download size={14}/> Tải Word</button>}
  {a.state==='error'&&<button onClick={()=>counter.retry(a)}>Thử tạo lại</button>}
  <button onClick={()=>open(false)}>Xem báo cáo</button><button onClick={()=>open(true)}>Xem chứng từ</button>
  </div>
  {a.requested&&<small>Đã yêu cầu tải. Nếu trình duyệt chặn, chọn Tải Word.</small>}
  {data&&<>
   <button onClick={()=>set(undefined)}>Thu gọn</button>
   <small>{data.work.profile} · Chốt đến dòng {data.last} · {data.source.length} chứng từ</small>
   <Analysis key={detail?'sources':'overview'} book={data.book} detail={detail}/>
   <details data-handover><summary>Việc còn tồn tại mốc chốt</summary>
    {data.work.tasks.filter(t=>t[4]!=='Đã nghiệm thu').map(t=><div key={t[1]}>
      <b>{t[0]} · {t[2]}</b>
      <p>{t[1]} · {t[3]} · {t[4]} · Hạn gốc {t[5]} · {t[6]}</p>
      <button data-defer onClick={()=>counter.remind(t[1],data.at)}>Chuyển theo dõi sang 09:30 sáng mai</button>
    </div>)}
    {data.work.tasks.every(t=>t[4]==='Đã nghiệm thu')&&<small>Không có việc tồn được ghi nhận.</small>}
   </details>
   {a.version===1&&<details><summary>Điều chỉnh tài chính</summary><input aria-label="Lý do tạo phiên bản" value={reason} onChange={e=>why(e.target.value)}/>
   <button onClick={()=>counter.amend(a,reason)}>Duyệt bản v02 từ các bút toán bổ sung</button></details>}
  </>}
 </section>;
}
function Proof({row:r,b,edit}:{row:Row;b:Book;edit:boolean}){
 const [reason,why]=useState(''),[amount,set]=useState(0);
 const method=r.method?methods[r.method]:departments[r.dept];
 return <details data-proof={r.id}>
  <summary>{hh(r.at)} · {r.id} · {r.room} {r.label} · {fmt(r.amount)} đ</summary>
  <div>{r.stay} / {r.folio} · {method} · {r.by} · {r.status} · {r.shift} {r.ref&&'← '+r.ref}</div>
  {b.rows.filter(x=>x.ref===r.id).map(x=><div key={x.id}>→ {x.id} · {x.label} · {fmt(x.amount)}</div>)}
  {allocate(b.rows).filter(x=>x.line===r.id||x.payment===r.id).map(x=><div key={x.line+x.payment}>{x.payment} → {x.line} · {fmt(x.amount)}</div>)}
  {edit&&r.amount>0&&r.kind!=='gift'&&<div className="lx-row">
   <input type="number" aria-label="Số tiền" placeholder="VND" onChange={e=>set(+e.target.value)}/>
   <input aria-label="Lý do" placeholder="Lý do" onChange={e=>why(e.target.value)}/>
   <button onClick={()=>counter.act({type:r.method?'refund':'discount',id:r.folio,ref:r.id,amount,reason})}>Duyệt {r.method?'hoàn tiền':'giảm trừ'}</button>
  </div>}
 </details>;
}
function Analysis({book:b,detail=false,live=false}:{book:Book;detail?:boolean;live?:boolean}){
 const [date,set]=useState(''),[time,seek]=useState(''),[query,search]=useState(''),[dept,unit]=useState('');
 const [method,pay]=useState(''),[status,state]=useState(''),[drill,focus]=useState(detail?'Tất cả':'');
 const d=date?Date.parse(date)/86400000:day(b.now);
 const at=Math.min(b.now,d*1440+(time?slotMinute(time):1439));
 const t=totals(b,at);
 const byMethod=Object.entries(methods).map(([k,label])=>{
  const rows=t.rows.filter(r=>r.method===k);
  return label+' '+fmt(sum(rows))+' (hoàn '+fmt(-sum(rows.filter(r=>r.kind==='refund')))+')';
 });
 const values=[...indicators(t),['Trà chiều',t.tea],['Bar',t.bar],['Minibar',t.mini],['Hồ bơi',t.pool],['Khác',t.other]] as [string,number][];
 const filters=[['Bộ phận',departments,unit],['Hình thức',methods,pay],['Trạng thái',Object.fromEntries(b.rows.map(x=>[x.status,x.status])),state]] as const;
 const drillDept:Record<string,string>={'Doanh thu phòng':'room','Trà chiều':'tea',Bar:'bar',Minibar:'mini','Hồ bơi':'pool','Khác':'other'};
 const source=(detail||['Dư thuần đầu kỳ','Khách còn nợ','Khách ứng dư','Dư thuần cuối','Ứng đã phân bổ'].includes(drill)?b.rows.filter(r=>r.at<=at):t.rows);
 const rows=source.filter(r=>(!dept||r.dept===dept)&&(!method||r.method===method)&&(!status||r.status===status)&&
  (!drillDept[drill]||r.dept===drillDept[drill])&&(!['Thu ròng','Tổng thu','Hoàn tiền'].includes(drill)||money(r))&&
  [r.room,r.stay,r.id,r.folio].join(' ').includes(query.trim().toUpperCase()));
 return <div className="ma-analysis">
  <small>{stamp(at)} ICT · Đêm bán {t.sold}/{t.available} · Công suất {t.occupancy} · ADR {t.adr} · RevPAR {t.revpar}</small>
  {live&&<div className="lx-row">
   <input type="date" aria-label="Ngày nghiệp vụ" min={iso(day(b.start))} max={iso(day(b.now))} value={date||iso(day(b.now))} onChange={e=>set(e.target.value)}/>
   <input type="time" aria-label="Tính đến" value={time} onChange={e=>seek(e.target.value)}/>
  </div>}
  {b.legacy&&<span>Chưa có dữ liệu lịch sử trước {stamp(b.start)}</span>}
  <div className="ma-values">{values.map(([label,n])=><button data-stat={label} key={label} aria-pressed={drill===label} onClick={()=>focus(label)}>
   {label}<strong>{fmt(n)} đ</strong></button>)}</div>
  <small>{byMethod.join(' · ')}</small>
  <b>{t.variance||t.issues.length?'Cần đối soát '+t.issues.join(', '):'Đã cân đối'} · {t.open} sổ có số dư hoặc cần xử lý</b>
  <button onClick={()=>focus('Tất cả')}>Xem từng chứng từ</button>
  {drill&&<>
   <strong>{drill} · {rows.length} dòng</strong>
   <div className="lx-row">{filters.map(([name,list,pick])=><select key={name} aria-label={name} onChange={e=>pick(e.target.value)}>
    <option value="">{name}</option>{Object.entries(list).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>)}
    <input placeholder="Phòng / lượt / sổ / mã" onChange={e=>search(e.target.value)}/></div>
   {rows.slice().reverse().map(row=><Proof key={row.id} {...{row,b}} edit={live&&at===b.now}/>)}
  </>}
 </div>;
}
export function Director({mail=false}:{mail?:boolean}){
 const {book:b,mail:docs,error,notice}=useSyncExternalStore(counter.subscribe,counter.read);
 const [rate,set]=useState(50);
 if(!b||!counter.gm)return <small>{error||'Đang đồng bộ phiên…'}</small>;
 return <div className="ma-files">
  {error&&<p role="alert">{error}</p>}
  {notice&&<small role="status">{notice}</small>}
  <strong>{mail?'Tài liệu nội bộ · '+docs.filter(a=>!a.read).length+' chưa đọc':'Cuối ngày · '+b.id.slice(9,17)}</strong>
  {!mail&&<label><input type="checkbox" checked={b.auto} onChange={e=>counter.act({type:'auto',value:e.target.checked})}/> Tự tải bản cuối ngày khi có báo cáo</label>}
  {!docs.length&&<small>Chốt tự động lúc 17:00 và 23:59 theo giờ khách sạn.</small>}
  {[...new Set(docs.map(a=>day(a.at)))].map((d,i)=><details key={d} open={i===0}><summary>{iso(d)}</summary>
   {docs.filter(a=>day(a.at)===d).map(a=><Document key={a.id} a={a}/>)}</details>)}
  {!mail&&<>
   {b.folios.map(f=><div key={f.id}>
    {f.dispute&&<button onClick={()=>counter.act({type:'resolve',id:f.id})}>{f.id} · Đã kiểm tra, giữ nguyên bảng kê</button>}
    {f.incident&&!f.incident.approved&&f.state==='in'&&<section className="ma-doc">Điều hòa 405 · {f.stay} · {f.incident.id}
     <p>Sửa tại chỗ hoặc đổi 406 cùng hạng, giữ nguyên giá. Trà hỗ trợ 120.000 đ trên hạn mức {fmt(b.supportLimit)} đ. Khách xác nhận trước khi đổi.</p>
     <button data-approve-move onClick={()=>counter.act({type:'approve',id:f.id})}>Duyệt đổi phòng và tặng trà</button></section>}
   </div>)}
   {Object.entries(b.rooms).map(([room,k])=><button key={room} data-clean={room} onClick={()=>counter.act({type:'clean',room})}>{room} · {k==='dirty'?'Chờ dọn · Xác nhận đã dọn':k==='repair'?'Dừng bán · Xác nhận đã sửa':'Chờ nghiệm thu · Xác nhận đạt'}</button>)}
   <details><summary>Chính sách cọc · {b.deposit}%</summary><input type="number" min={1} max={100} value={rate} onChange={e=>set(+e.target.value)}/>
    <button onClick={()=>counter.act({type:'policy',percent:rate})}>Áp dụng cho đặt mới</button></details>
   <strong>Doanh thu và thanh toán</strong><Analysis book={b} live/>
  </>}
 </div>;
}
