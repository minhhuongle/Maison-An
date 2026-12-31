import {useRef,useState,useSyncExternalStore} from 'react';
import {useLandingLanguage} from '../../i18n/LandingLanguageContext';
import {moonUp,ceremonies,completed,type Ceremony} from './festival';
import type {Journey} from './journey';
import {hallNames,type Estate} from './estate';
const money=(n:number)=>n.toLocaleString('vi-VN')+' đ';
const hh=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export function ExecutiveEvents({data:d,world}:{data:Estate;world:Journey}){
 const en=useLandingLanguage().language==='en';
 const labels:Record<string,string>={'Kỷ niệm':'Anniversary','Kết hôn':'Wedding','Trăng mật':'Honeymoon','Khai tiệc':'Reception','Tranh cãi':'Dispute','Hủy hôn':'Cancelled','Kết thúc':'Complete','Chuẩn bị':'Preparation'};
 const label=(value:string)=>en?labels[value]??value:value;
 const minute=useSyncExternalStore(world.subscribeClock,world.readMinute)??d.minute;
 const available=moonUp(minute)&&world.readPreview()===undefined;
 const festival=world.festival;
 useSyncExternalStore(festival.subscribe,festival.snapshot);
 const pairs=completed(d),cue=festival.active;
 const [kind,choose]=useState<Ceremony>('Kỷ niệm');
 const panel=useRef<HTMLDetailsElement>(null);
 const play=(book:boolean)=>{
  const t=performance.now()/1000;
  if(!book)festival.preview(d,t);
  else if(kind==='Kỷ niệm')festival.anniversary(d,t);
  else festival.complete(kind,d,t);
  if(!festival.active)return;
  if(panel.current)panel.current.open=false;
  if(!['panorama','overview','rooftop','exterior'].includes(world.get().camera)){
   if(world.get().observation)world.observe();
   world.view('panorama');
  }
 };
 return <details className="an-events" ref={panel}>
  <summary>{en?'Events & parking':'Tiệc & bãi xe'} · {money(d.total)}</summary>
  <section>
   <div className="an-ceremony">
    <strong>{en?'Celebrations · Drones & fireworks':'Chúc phúc · Drone & pháo hoa'}</strong>
    {!available&&<small>{en?'Available at night on the live clock.':'Dùng vào ban đêm với đồng hồ trực tiếp.'}</small>}
    <span role="status">{cue?label(cue.kind)+' · '+cue.pair:pairs.length?pairs.length+(en?' married couples':' cặp đã kết hôn'):en?'No weddings completed today.':'Chưa có cặp đôi đã kết hôn hôm nay.'}</span>
    <button type="button" disabled={!available||!pairs.length} onClick={()=>play(false)}>{en?'Preview drones':'Phát thử drone'}</button>
    <button type="button" disabled={!available||pairs.length<2} onClick={()=>play(false)}>{en?'Another couple':'Đổi cặp ngẫu nhiên'}</button>
    {cue&&<button type="button" onClick={()=>festival.stop()}>{en?'Stop show':'Dừng trình diễn'}</button>}
    <label>{en?'Ceremony':'Đặt lễ'} <select value={kind} onChange={e=>choose(e.target.value as Ceremony)}>
     {ceremonies.map(k=><option key={k}>{label(k)}</option>)}
    </select></label>
    <button type="button" disabled={!available||!pairs.length} onClick={()=>play(true)}>{en?'Confirm celebration':'Hoàn tất đặt lễ'}</button>
    {festival.bookings.slice(-3).reverse().map(r=><small key={r.id}>{hh(r.minute%1440)} · {label(r.kind)} · {r.pair}</small>)}
   </div>
   <strong>{en?'Weddings · Level 3':'Tiệc cưới · Tầng 3'}</strong>
   {d.weddings.map((w,i)=><div key={i}>{hallNames[w.hall]} · {hh(w.start)}–{hh(w.end)}<br/>
    {w.couple} · {label(w.status)} · {money(w.contract)}
    {w.penalty>0&&<b> · {en?'Compensation 200%':'Bồi thường 200%'} {money(w.penalty)}</b>}</div>)}
   <strong>{en?'Parking fees':'Vé xe · Đã thu'} {money(d.parking)}</strong>
   {d.tickets.filter(t=>t.enter<=d.minute).reverse().map(t=><div key={t.id}>{t.model} {t.paint} · {hh(t.enter)} {t.paid?'→ '+hh(t.leave):en?'· Parked':'· Đang đỗ'} · {t.slot===0?(en?'VIP free':'VIP miễn phí'):money(t.fee)}</div>)}
  </section>
 </details>
}
