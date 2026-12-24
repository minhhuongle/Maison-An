import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {ChevronLeft,Clock3,KeyRound,ReceiptText,X} from 'lucide-react';
import {passTimes,pastryChoices,teaChoices,type Journey,type Snapshot} from '../journey';
import {Workspace} from '../management/simulation/workspace';
import {lightingAtMinute,type Lighting} from '../showcaseState';
import {useLandingLanguage} from '../../../i18n/LandingLanguageContext';
import {counter,download} from './store';
import {GuestVoice} from '../GuestVoice';
import {advanceDue,allocate,balance,canBook,day,fmt,hh,iso,lines,methods,money,net,products,quote,remaining,revenue,
 rooms,slotMinute,stamp,sum,tickets,validPass,type Book,type Method,type Pass,type Stay} from './ledger';
import './commerce.css';

const passNames={tea:'Trà chiều',pool:'Hồ bơi',both:'Trà và hồ bơi'};
const labels={hold:'Giữ chỗ',in:'Đang ở',reserved:'Đã đặt',ticket:'Đã mua vé',used:'Đã dùng vé',closed:'Đã trả phòng',cancelled:'Đã hủy',expired:'Hết hạn'};
const warning='Chứng từ trải nghiệm · Không có giá trị thanh toán';
const act=counter.act;
const dateValue=(s:string)=>Date.parse(s)/86400000;
const partySizes:Record<string,number>={mot:1,hai:2,ba:3,bon:4,nam:5,sau:6,one:1,two:2,three:3,four:4,five:5,six:6};
export default function GuestDesk({world,state,focus,setPreset}:{world:Journey;state:Snapshot;focus:()=>void;setPreset:(preset:Lighting)=>void}){
 const [board]=useState(()=>new Workspace(localStorage));
 const {book,error}=useSyncExternalStore(counter.subscribe,counter.read);
 useEffect(()=>{board.openVisitor();return counter.bind(board,'guest');},[board]);
 const period=book&&lightingAtMinute(book.now);
 useEffect(()=>{if(period)setPreset(period);},[period,setPreset]);
 const mine=counter.own();
 const active=mine.find(f=>f.state==='in')??mine.find(f=>book&&validPass(book,f));
 useEffect(()=>{
  if(active)world.reconcileGuest(active.id);
  else if(state.dayPass){
   const old=mine.slice().reverse().find(f=>f.state==='used');
   if(old)world.reconcileGuest(old.id);
  }
 },[book,active,state.dayPass,world]);
 const panel=state.panel;
 if(!panel||!['reception','confirmed','day-pass','ledger','shop','menu','tea-menu'].includes(panel))return null;
 if(!book||counter.gm)return <div className="ma-sale">{error||'Đang mở sổ…'}<button onClick={()=>world.dismissPanel()}>Đóng</button></div>;
 return <Desk key={panel} {...{book,world,state,focus,active}}/>;
}
type Screen='home'|'walk'|'code'|'ticket'|'bill'|'services'|'checkout';
function Desk({world,book:b,state,focus,active}:{world:Journey;state:Snapshot;book:Book;focus:()=>void;active?:Stay}){
 const {t,language}=useLandingLanguage();
 const en=language==='en';
 const [view,set]=useState<Screen>(['shop','menu','tea-menu'].includes(state.panel!)?'services':active?'bill':'home');
 const [id,pick]=useState(active?.id);
 const [code,enter]=useState('');
 const [request,prepare]=useState<{ticket:Pass;people:number}>({ticket:'tea',people:1});
 const [until,seek]=useState('17:00');
 const {busy,error}=counter.read();
 const own=counter.own(),f=own.find(x=>x.id===id);
 const modal=useRef<HTMLDivElement>(null);
 const desk=['confirmed','reception','day-pass'].includes(state.panel!);
 const close=()=>{world.dismissPanel();focus();};
 useEffect(()=>{world.keys.clear();modal.current?.focus({preventScroll:true});},[world]);
 useEffect(()=>{if(modal.current)modal.current.scrollTop=0;},[view,f?.payment?.id,f?.order?.id,error]);
 const go=(v:Screen)=>{counter.clear();set(v);};
 const show=(key:string)=>{pick(key);go('bill');};
 const lookup=()=>{
  const found=own.find(x=>x.code===code.toUpperCase().trim());
  if(!found)return counter.fail(Error('Mã không thuộc khách trong phiên này. Vui lòng kiểm tra lại.'));
  if(['expired','cancelled','closed','in'].includes(found.state))return counter.fail(Error(labels[found.state]+' · Xem lịch sử bên dưới.'));
  show(found.id);
 };
 const service=active?.id===f?.id;
 function respond(q:string){
  if(/\b(cam on|thanks|thank you)\b/.test(q))return en?'My pleasure. Enjoy your stay!':'Rất hân hạnh được phục vụ quý khách!';
  if(/\b(hoa don|chi tieu|thanh toan|bill|pay|history|lich su|tra phong|check ?out)\b/.test(q)){
   if(active&&desk&&active.state==='in'&&/tra phong|check ?out/.test(q)){
    pick(active.id);go('checkout');
    return en?'Please review your check-out details below.':'Mời quý khách kiểm tra thông tin trả phòng bên dưới.';
   }
   if(active||f){show((active??f)!.id);return en?'Here is your bill.':'Mời quý khách xem chi tiết hóa đơn.';}
   go('home');
   return own.length?(en?'Choose a booking from your history.':'Mời quý khách chọn đặt chỗ trong lịch sử.'):(en?'No bookings yet.':'Quý khách chưa có đặt chỗ nào.');
  }
  if(active){
   if(!active.inspection&&/dich vu|goi mon|menu|service|order|tea|pool|tra chieu|ho boi/.test(q)){
    pick(active.id);go('services');
    return en?'Please choose a service below.':'Mời quý khách chọn dịch vụ bên dưới.';
   }
   return en?'I can show your bill or available services.':'Em có thể giúp quý khách xem hóa đơn hoặc chọn dịch vụ.';
  }
  if(!desk)return en?'Please visit reception for bookings.':'Mời quý khách đến quầy lễ tân để đặt chỗ.';
  const ref=q.match(/\ban\s*(\d{4,})\b/);
  if(ref||(!/chua dat|khong co|no reservation|don t have/.test(q)&&/da dat|dat truoc|ma dat|tra cuu|nhan phong|check ?in|have a (room )?(reservation|booking)|booked/.test(q))){
   if(ref)enter('AN-'+ref[1]);
   go('code');
   return en?'May I have your booking reference?':'Quý khách vui lòng kiểm tra mã đặt phòng rồi chọn Tra cứu.';
  }
  const count=q.match(/\b(\d+|mot|hai|ba|bon|nam|sau|one|two|three|four|five|six) (nguoi|khach|guests?|people)\b/)?.[1];
  const people=count?(partySizes[count]??Number(count)):request.people;
  if(people>6||people<1)return en?'Please choose 1 to 6 guests.':'Mỗi lượt đặt dành cho 1 đến 6 khách.';
  const pool=/ho boi|be boi|di boi|pool|swim/.test(q), tea=/tra chieu|phong tra|\btea\b/.test(q);
  if(pool||tea||/dich vu|trong ngay|day pass|day experience|combo/.test(q)||(view==='ticket'&&!!count&&!/dat phong|room/.test(q))){
   const ticket=pool&&tea||/combo/.test(q)?'both':pool?'pool':tea?'tea':request.ticket;
   prepare({ticket,people});go('ticket');
   const next=passTimes[ticket].find(t=>slotMinute(t)>=b.now%1440&&remaining(b,ticket,t)>=people);
   if(!next)return en?'No suitable slots remain today.':'Hôm nay đã hết khung giờ phù hợp. Mời quý khách chọn dịch vụ khác.';
   const price=fmt(tickets[ticket]);
   return en?`The next slot is at ${next}, VND ${price} per person.`:`Khung giờ gần nhất là ${next}, giá ${price} đồng mỗi khách.`;
  }
  if(/phong|o lai|room|stay|walk in|book|no reservation|chua dat|khong dat truoc/.test(q)||(view==='walk'&&count)){
   const today=day(b.now);
   const available=rooms.filter(r=>canBook(b,r.roomId,today,today+1,people));
   prepare({ticket:request.ticket,people});go('walk');
   if(!available.length)return en?'No rooms for tonight. Try another date.':'Tối nay đã hết phòng phù hợp. Quý khách có thể chọn ngày khác.';
   const price=fmt(Math.min(...available.map(r=>r.price)));
   return en?`Tonight we have ${available.length} rooms from VND ${price}.`:`Tối nay còn ${available.length} phòng phù hợp, giá từ ${price} đồng một đêm.`;
  }
  return en?'Welcome! Would you like a room, afternoon tea or a pool pass?':'Xin chào quý khách! Em có thể giúp đặt phòng, tra cứu đặt chỗ, đặt trà chiều hoặc vé hồ bơi.';
 }
 return <div className="ma-sale-back" onPointerDown={e=>e.stopPropagation()} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')close();}}>
 <div className="ma-sale" role="dialog" aria-modal="true" tabIndex={-1} ref={modal} aria-label="Aurelia Grand Saigon">
  <header>{view!=='home'&&<button aria-label="Quay lại" onClick={()=>go(view==='checkout'||view==='services'?'bill':'home')}><ChevronLeft size={17}/></button>}
   <div><small>AURELIA GRAND SAIGON</small><strong>{desk?t('Lễ tân'):en?'Guest account':'Sổ chi tiêu'} · {stamp(b.now)}</strong></div>
   <button aria-label="Đóng sổ" onClick={close}><X size={17}/></button>
  </header>
  <GuestVoice respond={respond} disabled={busy}/>
  {error&&<p role="alert">{error}</p>}
  <fieldset disabled={busy}>
  {view==='home'&&<>
   {desk&&!active&&<>
    <b>{en?'Welcome to Aurelia':'Chào mừng quý khách đến Aurelia'}</b>
    <button data-choice="reserved" onClick={()=>go('code')}>{t('Tôi đã đặt phòng trước')}</button>
    <button className="primary" data-choice="walk-in" onClick={()=>go('walk')}>{t('Tôi muốn đặt phòng tại khách sạn')}</button>
    <button data-choice="day" onClick={()=>go('ticket')}>{t('Tôi muốn sử dụng dịch vụ trong ngày')}</button>
   </>}
   {!desk&&!own.length&&<p>Hãy đến quầy lễ tân để đặt phòng hoặc mua vé.</p>}
   {!!own.length&&<strong>{en?'My history':'Lịch sử của tôi'}</strong>}
   {own.slice().reverse().map(x=><button key={x.id} data-history={x.id} onClick={()=>show(x.id)}><ReceiptText size={15}/>{x.code} · {x.room||passNames[x.ticket!]} · {labels[x.state]}</button>)}
  </>}
  {view==='code'&&<form onSubmit={e=>{e.preventDefault();lookup();}}><label>Mã đặt phòng<input required value={code} placeholder="AN-…" onChange={e=>enter(e.target.value)}/></label><button className="primary">Tra cứu</button></form>}
  {(view==='walk'||view==='ticket')&&<Reserve key={view+request.ticket+request.people} {...{b,show,request}} pass={view==='ticket'}/>}
  {f&&view!=='home'&&view!=='code'&&view!=='walk'&&view!=='ticket'&&<>
   <div className="ma-ticket"><strong>{f.code}　{f.ticket?passNames[f.ticket]+' · '+f.slot:rooms.find(r=>r.roomId===f.room)?.grade+' '+f.room}</strong>
    <span>{labels[f.state]} · {f.people} khách · {f.stay} / {f.id}</span>
    <span>{iso(f.in)}{!f.ticket&&' → '+iso(f.out)}</span>
   </div>
   {f.payment?<Pay {...{b,f}} purpose={f.payment.purpose}/>:f.order?<Service {...{b,f,world,state}}/>:<>
    {view==='services'&&service?<Service {...{b,f,world,state}}/>:<>
     {['hold','reserved','ticket'].includes(f.state)&&<>
      <div>{f.out-f.in} × {fmt(f.rate)} đ · Ưu đãi {fmt(f.off)} đ · Phụ thu 0 đ</div>
      <b>Trọn gói đã gồm thuế phí · {fmt(quote(f))} đ</b>
      <div>Đã ứng {fmt(net(b,f))} đ · Còn theo hợp đồng {fmt(quote(f)-net(b,f))} đ</div>
      {f.state==='hold'&&<span>Giữ chỗ {f.until-b.now} phút · đến {hh(f.until)}</span>}
      {desk&&!active&&<>
       {advanceDue(b,f)>0?<Pay {...{b,f}} purpose="advance"/>:<>
        {!f.ticket&&f.state==='reserved'&&(b.now<f.in*1440+840?
         <button disabled={f.bags} onClick={()=>act({type:'bags',id:f.id})}>{f.bags?'Đã gửi hành lý':'Gửi hành lý'} · Nhận từ 14:00 ngày {iso(f.in)}</button>:
         <button data-issue className="primary" onClick={async()=>{if(await act({type:'assign',id:f.id}))world.reconcileGuest(f.id,true);}}><KeyRound size={17}/>Xác nhận nhận phòng và trao thẻ</button>)}
        {f.ticket&&<button data-redeem className="primary" onClick={async()=>{if(await act({type:'redeem',id:f.id}))world.reconcileGuest(f.id,true);}}>Kiểm vé và phục vụ · {f.slot}</button>}
       </>}
       <button onClick={()=>act({type:'cancel',id:f.id})}>Hủy đặt chỗ</button>
      </>}
     </>}
     {f.incident&&<div className="ma-ticket">Sự cố {f.incident.id} · Điều hòa 405
      {!f.incident.approved?' · Chờ Giám đốc':!f.incident.moved?
       <button onClick={()=>act({type:'move',id:f.id})}>Đồng ý đổi sang 406 · giữ nguyên giá</button>:!f.incident.gift?
       <button onClick={()=>act({type:'gift',id:f.id})}>Nhận trà hỗ trợ · 0 đ</button>:' · Đã nhận trà tặng'}
     </div>}
     {service&&view!=='checkout'&&<>
      {desk&&<button className="primary" data-choice={f.ticket?'service-lift':'follow-bell'} onClick={()=>{world.closePanel();focus();}}>{f.ticket?'Đến thang máy':f.bags?'Nhận hành lý và theo Bellboy':t('Theo nhân viên hành lý')}</button>}
      {!f.inspection&&<button data-shop onClick={()=>go('services')}>Dịch vụ · Chọn món</button>}
      {f.state==='in'&&desk&&<button data-checkout onClick={()=>go('checkout')}>Trả phòng</button>}
      {f.state==='in'&&day(b.now)===f.out&&<button onClick={()=>act({type:'extend',id:f.id})}>Gia hạn một đêm</button>}
     </>}
     <Bill {...{b,f}}/>
     {desk&&f.state==='in'&&view==='checkout'&&<Checkout {...{b,f,world}}/>}
    </>}
   </>}
  </>}
  <details className="ma-wait"><summary><Clock3 size={14}/> {en?'Wait until':'Chờ đến'} · {hh(b.now)} ICT</summary>
   <div className="sale-row"><input aria-label="Chờ đến" type="time" value={until} onChange={e=>seek(e.target.value)}/>
   <button data-wait onClick={()=>{const v=slotMinute(until);void counter.wait((day(b.now)+Number(v<=b.now%1440))*1440+v);}}>Đến {until} {slotMinute(until)<=b.now%1440?'ngày mai':''}</button></div>
   <button onClick={()=>counter.wait(b.now+5)}>+5 phút</button>
  </details>
  </fieldset>
 </div></div>;
}
function Reserve({b,pass,show,request}:{b:Book;pass:boolean;show:(id:string)=>void;request:{ticket:Pass;people:number}}){
 const d=day(b.now);
 const [start,setStart]=useState(d),[end,setEnd]=useState(d+1),[people,count]=useState(request.people);
 const [ticket,select]=useState<Pass>(request.ticket),[grade,setGrade]=useState(''),[view,setView]=useState(''),[amenity,setAmenity]=useState('');
 const options=rooms.filter(r=>canBook(b,r.roomId,start,end,people)&&(!grade||r.grade===grade)&&(!view||view===r.view)&&
  (!amenity||amenity===r.bed||amenity==='Bồn tắm'&&r.bath||amenity==='Bàn ăn'&&r.dining));
 async function book(room:string,slot?:string){
  const key=await act({type:'reserve',start:pass?d:start,end:pass?d+1:end,people,room,slot,ticket:pass?ticket:undefined});
  if(typeof key==='string')show(key);
 }
 return <>
 {!pass&&<div className="sale-row">
  <label>Ngày đến<input type="date" min={iso(d)} value={iso(start)} onChange={e=>{if(e.target.value){const n=dateValue(e.target.value);setStart(n);setEnd(Math.max(n+1,end));}}}/></label>
  <label>Ngày đi<input type="date" min={iso(start+1)} value={iso(end)} onChange={e=>{if(e.target.value)setEnd(dateValue(e.target.value));}}/></label>
 </div>}
 <label>Số khách<input type="number" min={1} max={6} value={people} onChange={e=>count(+e.target.value)}/></label>
 {pass?<>
  <div className="sale-row">{(Object.keys(tickets) as Pass[]).map(k=><button key={k} data-service-choice={k} aria-pressed={ticket===k} onClick={()=>select(k)}>{passNames[k]}</button>)}</div>
  <b>{fmt(tickets[ticket])} đ / khách · hiệu lực 2 giờ</b>
  {passTimes[ticket].map(t=>{const n=remaining(b,ticket,t);return <button key={t} data-slot={t} disabled={n<people||slotMinute(t)<b.now%1440} onClick={()=>book('',t)}>{t} · Còn {n} chỗ</button>;})}
 </>:<>
  <div className="sale-row">{[['Hạng','Deluxe','Executive','Suite'],['Hướng','Phố','Sông'],['Tiện ích','Bồn tắm','Bàn ăn','King','Twin']].map(([name,...opts],i)=>
   <select key={name} aria-label={name} onChange={e=>[setGrade,setView,setAmenity][i](e.target.value)}><option value="">{name}</option>{opts.map(x=><option key={x}>{x}</option>)}</select>)}</div>
  <small>{options.length} phòng phù hợp · Giá trọn gói mỗi đêm</small>
  <div className="ma-room-list">{options.map(r=><button key={r.roomId} data-room-id={r.roomId} onClick={()=>book(r.roomId)}>
   <strong>{r.roomId}</strong> {r.grade} · {r.bed} · {r.view}<b>{fmt(r.price)} đ</b></button>)}</div>
 </>}
 </>;
}
function Pay({b,f,purpose}:{b:Book;f:Stay;purpose:'order'|'advance'|'balance'}){
 const {language}=useLandingLanguage();
 const p=f.payment;
 const [full,set]=useState(f.percent===100),[method,choose]=useState<Method>('cash'),[cash,give]=useState(''),[qr,image]=useState('');
 const amount=p?.amount??(purpose==='order'?f.order!.total:purpose==='balance'?balance(b,f):advanceDue(b,f,full?100:f.percent));
 useEffect(()=>{
  if(p?.method==='qr')void import('qrcode').then(q=>q.toDataURL('SIM:'+p.token+':'+p.amount+':'+p.until,{margin:2,width:148})).then(image).catch(counter.fail);
 },[p?.id]);
 const result=(outcome:'success'|'verify'|'cancel'|'unknown'|'failed')=>act({type:'result',intent:p!.id,id:f.id,outcome,tender:+cash});
 return <>
 <p className="ma-warning">{language==='en'?'No money will be transferred.':'Không chuyển tiền thật.'}</p>
 {!p&&purpose==='advance'&&!f.ticket&&f.percent!==100&&<div className="sale-row"><button aria-pressed={!full} onClick={()=>set(false)}>Đặt cọc {f.percent}%</button><button aria-pressed={full} onClick={()=>set(true)}>Trả đủ 100%</button></div>}
 <b>Cần thu ngay　{fmt(amount)} đ</b>
 {purpose==='advance'&&<small>Còn dự kiến sau khi thu {fmt(quote(f)-net(b,f)-amount)} đ · chưa gồm dịch vụ thêm</small>}
 {!p?<><div className="sale-row">{(Object.keys(methods) as Method[]).map(m=><button key={m} data-method={m} aria-pressed={method===m} onClick={()=>choose(m)}>{methods[m]}</button>)}</div>
 <button data-pay className="primary" onClick={()=>act({type:'pay',method,purpose,full,id:f.id})}>Xem lại · {methods[method]}</button></>:<>
  <span>{p.id} · {methods[p.method]} · {p.unknown?'Chưa rõ kết quả':'Chờ xác nhận đến '+hh(p.until)}</span>
  {p.unknown?<button onClick={()=>result('verify')}>Kiểm tra kết quả giao dịch cũ</button>:<>
   {p.method==='cash'?<><label>Tiền khách đưa<input inputMode="numeric" type="number" aria-label="Tiền khách đưa" value={cash} onChange={e=>give(e.target.value)}/></label>
    <span>{+cash>=amount?'Trả lại '+fmt(+cash-amount):'Còn thiếu '+fmt(amount- +cash)} đ</span></>:p.method==='qr'?
     qr&&<img alt="QR nội bộ" width="148" height="148" src={qr}/>:<div className="ma-card">MAISON AN　/　POS • DEMO 01</div>}
   <button className="primary" data-confirm disabled={p.method==='cash'&&+cash<amount||p.method==='qr'&&!qr} onClick={()=>result('success')}>{p.method==='cash'?'Trả tiền thừa và xác nhận':p.method==='card'?'Chạm thẻ mẫu vào POS':'Xác nhận quét mã'}</button>
   <div className="sale-row"><button onClick={()=>result('cancel')}>Hủy</button>
   {p.method!=='cash'&&<><button onClick={()=>result('unknown')}>Mất xác nhận</button><button onClick={()=>result('failed')}>Thử lỗi</button></>}</div>
  </>}
 </>}
 </>;
}
function Bill({b,f}:{b:Book;f:Stay}){
 const rows=lines(b,f),alloc=allocate(rows),due=balance(b,f);
 const items=rows.filter(r=>revenue(r)||money(r)||r.kind==='gift');
 const desc=items.map(r=>[stamp(r.at),r.id,r.label,r.method?methods[r.method]:r.status,fmt(r.kind==='gift'?0:r.amount)+' đ',r.by].join(' · '));
 const total='Phát sinh '+fmt(sum(rows.filter(revenue)))+' đ · Thu ròng '+fmt(net(b,f))+' đ · '+(due<0?'Ứng dư ':'Còn nợ ')+fmt(Math.abs(due))+' đ';
 const places=f.segments.map(x=>x.room+' · '+stamp(x.from)+(x.end?' – '+stamp(x.end):'')).join(' → ');
 const invoice=['AURELIA GRAND SAIGON',warning,'Hóa đơn minh họa '+f.invoice+' / '+f.code,places,...desc,'Giá đã gồm thuế phí',total].join('\n');
 return <>
 {f.invoice&&<><b>Hóa đơn {f.invoice} · Đã trả hành lý, thu thẻ. Hẹn gặp lại quý khách!</b>
 <button className="primary" data-invoice onClick={()=>download(new Blob([invoice],{type:'text/plain;charset=utf-8'}),f.code+'-'+f.invoice+'.txt')}>Tải hóa đơn minh họa</button></>}
 <b>{total}</b>
 {f.state==='in'&&<small>Tiền phòng đã chốt {fmt(sum(rows.filter(x=>x.kind==='night')))} đ · Dịch vụ {fmt(sum(rows.filter(x=>x.kind==='sale')))} đ · Giảm trừ {fmt(-sum(rows.filter(x=>x.kind==='discount')))} đ · Hoàn {fmt(-sum(rows.filter(x=>x.kind==='refund')))} đ</small>}
 {places&&<small>{places} · {rows.filter(r=>r.kind==='night').length} đêm · Đã gồm thuế phí</small>}
 {items.map((r,i)=><details key={r.id}><summary>{desc[i]}</summary>
 {r.kind==='sale'&&<div>Còn thu {fmt(r.amount+sum(rows.filter(x=>x.kind==='discount'&&x.ref===r.id))-alloc.filter(x=>x.line===r.id).reduce((n,x)=>n+x.amount,0))} đ</div>}
 {r.qty&&<div>Số lượng {r.qty}</div>}
 {r.ref&&<div>Tham chiếu {r.ref}</div>}
 {r.tender&&<div>Khách đưa {fmt(r.tender)} đ · Thối lại {fmt(r.tender-r.amount)} đ</div>}
 {alloc.filter(a=>a.line===r.id||a.payment===r.id).map(a=><div key={a.line+a.payment}>{a.payment} → {a.line} · {fmt(a.amount)} đ</div>)}
 </details>)}
 {rows.at(-1)?.kind==='event'&&<small>{rows.at(-1)?.label}</small>}
 </>;
}
function Checkout({b,f,world}:{b:Book;f:Stay;world:Journey}){
 const id=f.id,due=balance(b,f);
 return <>
 {!f.inspection?<button data-inspect onClick={()=>act({type:'inspect',id})}>Yêu cầu buồng phòng kiểm tra</button>:f.inspection!=='verified'?<>
  {f.inspection==='asked'&&!lines(b,f).some(r=>r.item==='minibar'&&revenue(r))&&<button onClick={()=>act({type:'extra',id})}>Kiểm đếm thiếu một nước trái cây</button>}
  <button data-accept onClick={()=>act({type:'accept',id})}>Xác nhận kiểm kê · {f.inspection==='extra'?'+150.000 đ':'Không phát sinh'}</button>
 </>:!f.dispute&& (due>0?<Pay {...{b,f}} purpose="balance"/>:due<0?<p>Chờ Giám đốc duyệt hoàn {fmt(-due)} đ.</p>:
 <button data-close className="primary" onClick={async()=>{if(await act({type:'close',id}))world.reconcileGuest(id);}}>Hoàn tất trả phòng</button>)}
 {f.dispute?<p>Chờ đối soát · {f.dispute}</p>:<button onClick={()=>act({type:'dispute',id})}>Yêu cầu đối soát</button>}
 </>;
}
function Service({b,f,world,state}:{b:Book;f:Stay;world:Journey;state:Snapshot}){
 const [qty,count]=useState(1),[tea,brew]=useState<string>(teaChoices[0]),[cake,bake]=useState<string>(pastryChoices[0]);
 const keys=state.panel==='tea-menu'?['tea','cake']:state.panel==='menu'?['cocktail','juice','mock','coffee']:state.panel==='shop'?
  state.floor===5?['cabana','pool']:['minibar','water','meal','laundry','spa']:Object.keys(products);
 const [item,select]=useState(keys[0]);
 const product=products[item],id=f.id,o=f.order;
 const included=item==='pool'||item==='tea'&&!!f.ticket&&!lines(b,f).some(r=>r.item==='tea'&&r.kind==='sale');
 const add=(post:boolean)=>act({type:'order',id,item,qty,post,detail:item==='tea'?tea+' · '+cake:undefined});
 async function serve(){
  if(!o||!await act({type:'serve',id}))return;
  if(state.panel==='tea-menu')world.orderTea(tea,cake);
  if(state.panel==='menu')world.order(products[o.item].name);
 }
 return o?<><b>{o.label} × {o.qty} · {fmt(o.total)} đ</b>
 {o.post||o.paid||!o.total?<button className="primary" data-serve onClick={serve}>Xác nhận nhận món / sử dụng</button>:<Pay {...{b,f}} purpose="order"/>}
 <button onClick={()=>act({type:'void',id})}>Hủy món</button></>:<>
 <label>Thực đơn<select data-product value={item} onChange={e=>select(e.target.value)}>{keys.map(k=><option value={k} key={k}>{products[k].name}</option>)}</select></label>
 {item==='tea'&&<div className="sale-row"><select value={tea} onChange={e=>brew(e.target.value)}>{teaChoices.map(k=><option key={k}>{k}</option>)}</select>
 <select value={cake} onChange={e=>bake(e.target.value)}>{pastryChoices.map(k=><option key={k}>{k}</option>)}</select></div>}
 <label>Số lượng<input type="number" min={1} max={10} value={qty} onChange={e=>count(+e.target.value)}/></label>
 <b>{included?'Đã gồm trong quyền lợi':fmt(product.rate)+' đ'} × {qty} · {fmt(included?0:product.rate*qty)} đ</b>
 <div className="sale-row"><button className="primary" data-now onClick={()=>add(false)}>{included||!product.rate?'Dùng quyền lợi':'Thanh toán ngay'}</button>
 {!f.ticket&&!!product.rate&&!included&&<button data-post onClick={()=>add(true)}>Ghi vào phòng</button>}</div>
 <button onClick={()=>world.dismissPanel()}>Hủy</button>
 </>;
}
