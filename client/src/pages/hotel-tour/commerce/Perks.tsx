import {fmt,net,lines,cardValid,hh,type Book,type Stay} from './ledger';
import {discountFor,perkIds,rewards,wallet,deliveryAt} from './loyalty';
import {counter} from './store';
import {status} from '../roomCalls';

export function Perks({b,f,preview,seek}:{b:Book;f:Stay;preview?:number;seek?:(minute?:number)=>void}){
 const at=preview??b.now, w=wallet(b,f.owner,f,at);
 const {job,phase,tray}=deliveryAt(f,at);
 const gross=(f.out-f.in)*f.rate;
 const blocked=preview!==undefined||counter.read().busy||!!(f.payment||f.order||f.inspection||f.dispute);
 const nightsPosted=lines(b,f).some(r=>r.kind==='night');
 const canClaim=f.state==='in'?cardValid(b,f):f.state==='hold'||f.state==='reserved';
 const from=f.segments[0]?.from;
 return <div className="ma-rewards">
  <strong>{w.tier} · {w.points} điểm</strong>
  {seek&&from!==undefined&&<div className="ma-seek">Xem lại · {hh(at)} {preview!==undefined&&<button onClick={()=>seek()}>Về hiện tại</button>}
   <input aria-label="Xem lại điểm và đơn 1807" type="range" min={from-1} max={b.now} value={at} onChange={e=>seek(Number(e.target.value))}/></div>}
  {preview!==undefined&&<small>Chỉ xem · {job?status({...job.order,room:job.room,phase,start:0}):'Chưa có đơn 1807'} · {tray?(tray.tea?'Khay trà chiều':'Khay ẩm thực'):'Bàn trống'}</small>}
  {from!==undefined&&at<from?<small>Chưa nhận phòng</small>:<>
   <span>Phòng {f.room} · Giá gốc {fmt(gross)} đ</span>
   {w.has('room')?<strong>Giảm {fmt(w.discount)} đ · Còn {fmt(gross-w.discount)} đ</strong>:<>
    {rewards.room.map(({pct,cost})=>{
     const due=gross-discountFor(f,pct);
     return <button key={pct} data-discount={pct} disabled={blocked||!canClaim||w.points<cost||nightsPosted||net(b,f)>due}
      onClick={()=>counter.act({type:'benefit',id:f.id,perk:'room',pct})}>−{pct}% · {cost} điểm → {fmt(due)} đ</button>;
    })}
    {(nightsPosted||net(b,f)>gross-discountFor(f,rewards.room[0].pct))&&<small>Đã chốt đêm hoặc ứng vượt giá ưu đãi. Bạn có thể dùng điểm ở lần đặt sau.</small>}
   </>}
   {perkIds.map(perk=>{
    const {label,cost}=rewards.perks[perk];
    const remaining=perk==='tea'?w.freeAfternoonTea?'Gọi 1807':w.teaInTransit?'Đang giao':'':perk==='pool'?w.pool?'Free Pool':'':[w.gym&&'Gym',w.spa&&'Spa'].filter(Boolean).join(' + ');
    return <button key={perk} data-perk={perk} disabled={blocked||!cardValid(b,f)||w.has(perk)||w.points<cost}
     onClick={()=>counter.act({type:'benefit',id:f.id,perk})}>{label} · {w.has(perk)?remaining?'0 đ · '+remaining:'Đã dùng':cost+' điểm'}</button>;
   })}
   <small>Mỗi ưu đãi dùng một lần trong kỳ ở. Gym và Spa mỗi dịch vụ một lượt.</small>
  </>}
 </div>;
}
