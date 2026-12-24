import {useState,useSyncExternalStore} from 'react';
import {counter} from '../../commerce/store';
import type {Workspace} from './workspace';
import {dayKey,occupancy,record} from '../../roomLedger';
import {paRooms} from '../../pa01';

const currency=(n:number|null)=>n===null?'—':n.toLocaleString('vi-VN',{maximumFractionDigits:0})+' ₫';
export function InventoryReport({board}:{board:Workspace}){
 const [offset,date]=useState(0),[id,select]=useState('301'),[net,price]=useState(2000000);
 const [proposal,preview]=useState<{day:number;id:string;net:number;state:'available'|'maintenance'|'sold';rev:number}>();
 const stock=board.data.pa01,day=dayKey(board.data.minute)+offset;
 const {book}=useSyncExternalStore(counter.subscribe,counter.read);
 const stays=book?.folios.filter(f=>f.owner.startsWith('walk-')&&f.room&&f.in<=day&&day<f.out&&['reserved','in','closed'].includes(f.state))??[];
 const booked=stays.find(f=>f.room===id);
 const blocked=!!booked||offset===0&&!!book?.rooms[id];
 const night={...stock.nights[day]};
 for(const stay of stays)if(!night[stay.room]||night[stay.room].state==='available'){
  night[stay.room]={state:'sold',net:stay.rate-Math.round(stay.off/(stay.out-stay.in))};
 }
 const k=occupancy({...stock,nights:{[day]:night}},day),state=stock.nights[day]?.[id]?.state??'available';
 const action=(to:'available'|'maintenance'|'sold')=>preview({day,id,state:to,net:to==='sold'?net:0,rev:stock.entries.length});
 const label={sold:'Bán phòng',maintenance:'Dừng bán để bảo trì',available:'Trả về quỹ phòng'};
 return <details className="lx-sheet"><summary>PA01 · Sổ đêm 24 phòng</summary>
   <div className="lx-row">
    <select aria-label="Đêm lưu trú" value={offset} onChange={e=>{date(+e.target.value);preview(undefined)}}>
      {['Đêm qua','Hôm nay','Ngày mai'].map((x,i)=><option key={x} value={i-1}>{x}</option>)}
    </select>
    <strong>{k.sold}/{k.rooms} · {k.occupancy===null?'—':k.occupancy.toLocaleString('vi-VN',{maximumFractionDigits:1})+'%'}</strong>
   </div>
   <p>Doanh thu phòng ròng {currency(k.net)} · ADR {currency(k.adr)} · RevPAR {currency(k.revpar)}</p>
   <small>Không tính dịch vụ. Sổ độc lập với báo cáo ước tính và kịch bản SC01.</small>
   <div className="lx-row">
    <select aria-label="Phòng PA01" value={id} onChange={e=>{select(e.target.value);preview(undefined)}}>
      {paRooms.map(r=><option key={r.roomId}>{r.roomId}</option>)}
    </select>
    {blocked&&<strong>{booked?'Đã đặt · '+booked.code:'Chờ buồng phòng bàn giao'}</strong>}
    {!blocked&&!proposal&&state==='available'&&<><input aria-label="Tiền phòng ròng" type="number" min="0" max="1000000000" step="1000" value={net} onChange={e=>price(+e.target.value)}/>
      <button onClick={()=>action('sold')}>Bán phòng</button><button onClick={()=>action('maintenance')}>Bảo trì</button></>}
    {!blocked&&!proposal&&state!=='available'&&<button onClick={()=>action('available')}>{state==='sold'?'Hủy đặt phòng':'Mở bán lại'}</button>}
    {proposal&&<><p>{label[proposal.state]} · {proposal.id} · {currency(proposal.net)}</p>
      <button disabled={blocked||board.blocked||proposal.day!==day||proposal.rev!==stock.entries.length||!Number.isSafeInteger(proposal.net)||proposal.net<0||proposal.net>1e9}
        onClick={()=>{if(!board.blocked&&proposal.day===day&&record(stock,day,id,proposal.state,proposal.net,proposal.rev,'A02'))board.saveBusiness();preview(undefined)}}>Xác nhận</button>
      <button onClick={()=>preview(undefined)}>Bỏ qua</button></>}
   </div>
   {stock.entries.filter(e=>e.day===day).slice(-10).reverse().map((e,i)=><p key={i}>GM · {e.id} · {label[e.state]} · {currency(e.net)}</p>)}
 </details>;
}
