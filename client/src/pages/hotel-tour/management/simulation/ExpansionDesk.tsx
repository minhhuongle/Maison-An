import {useLandingLanguage} from '../../../../i18n/LandingLanguageContext';
import {useSyncExternalStore} from 'react';
import {counter} from '../../commerce/store';
import type {Journey} from '../../journey';
import {hh,fmt} from '../../commerce/ledger';

export function ExpansionDesk({world,minute}:{world:Journey;minute:number}){
 useSyncExternalStore(counter.subscribe,counter.read);
 const office=world.expansion,d=office.current,f=d.finance;
 const en=useLandingLanguage().language==='en';
 const t=minute%1440;
 const activity=t>=540&&t<630?'Giao ban':t>=630&&t<720?'Tài chính':t>=930&&t<1005?'Thẩm định':t>=1020&&t<1110?'Quy hoạch':'GM';
 return <details className="an-invest">
  <summary>{en?'Investment ledger':'Sổ đầu tư'} · {en?(t>=540&&t<630?'Briefing':t>=630&&t<720?'Finance':t>=930&&t<1005?'Valuation':t>=1020&&t<1110?'Planning':'GM'):activity}</summary>
  <article onKeyDown={e=>e.stopPropagation()}>
   <header>{en?'GM · Day':'Giám đốc · Ngày'} {d.day} · {hh(minute)}</header>
   <strong>{en?'Available':'Khả dụng'} {fmt(office.available)} ₫</strong>
   {Array.from(office.contracts.values(),c=><p key={c.number}>{c.number} · {en?'Invested in lot':'Đã đầu tư lô'} {c.report.id} · {c.report.area} m² · {fmt(c.cost)} ₫</p>)}
   {d.decisions.map(r=><p key={r.id}>{en?'Lot':'Lô'} {r.id} · {r.reason||(en?'Invested / Expanded':'Đã đầu tư / Mở rộng quy mô')}</p>)}
   <h4>{en?'Planning and valuation':'Quy hoạch và thẩm định'}</h4>
   {d.plan&&<p>{d.plan.join(' / ')}</p>}
   {!d.surveys.length&&<p>{en?'Surveys at 08:30 and 13:30 · Files due at 16:45':'Đo đạc từ 08:30 và 13:30 · Nhận hồ sơ lúc 16:45'}</p>}
   {d.surveys.map(s=>{
    const r=d.reports.find(a=>a.id===s.id);
    return <section key={s.id}>
     <b>{hh(s.at)} · {en?'Lot':'Lô'} {s.id} · {s.area} m² · {en?'Perimeter':'Chu vi'} {s.perimeter} m</b>
     <p>{en?'Boundary':'Ranh'} ({s.boundary.join(', ')}) · {en?'Road':'Đường'} {s.road} m · {s.alert||(en?'No alerts':'Không có cảnh báo')}</p>
     {r&&<><p>{r.zone} · {r.legal} · {en?'Safety':'An toàn'} {r.safety}/100</p>
      <p>{en?'Price ':'Giá '}{fmt(r.ask)} ₫ · {en?'Valuation':'Định giá'} {fmt(r.value)} ₫ · {en?'Expected':'Kỳ vọng'} {r.roi}% · <strong>{r.recommendation}</strong></p></>}
    </section>;
   })}
   {f&&<><h4>{en?'Finance · 10:30':'Tài chính · 10:30'}</h4>
    <p>{en?'Daily ledger · Rooms':'Sổ trong ngày · Phòng'} {fmt(f.room)} ₫ · {en?'Dining':'Ẩm thực'} {fmt(f.dining)} ₫ · RF {fmt(f.rf)} ₫</p>
    <p>{en?'Forecast costs':'Chi phí dự kiến'} {fmt(f.costs)} ₫ · {en?'Margin':'Biên lợi nhuận'} {f.margin}% · {en?'Priority':'Ưu tiên'} {f.priority}</p>
    <p>{en?'Available':'Khả dụng'} {fmt(f.available)} ₫ · {en?'Suggested limit 90%':'Hạn mức đề xuất 90%'} {fmt(f.threshold)} ₫</p></>}
   <h4>{en?'Briefing · 09:00 – 10:30':'Giao ban · 09:00 – 10:30'}</h4>
   <p>{d.minutes??(d.agenda?(en?'Meeting in progress':'Đang họp'):(en?'Awaiting briefing':'Chờ giao ban'))}</p>
   {([[(en?'Carry-over':'Chuyển tiếp'),d.carried],[(en?'New':'Phát sinh'),d.agenda],[(en?'Closing':'Cuối ngày'),d.closing]] as const).map(([title,list])=>list&&<details key={title}>
    <summary>{title} · {list.length}</summary>{list.map(i=><p key={i.id}>{i.title}</p>)}
   </details>)}
   <h4>{en?'Shift log':'Nhật ký ca'}</h4>
   {d.log.map((row,i)=><p key={i}>{hh(row.at)} · {row.label}</p>)}
  </article>
 </details>;
}
