import {counter} from './commerce/store';
import {wallet,rewards} from './commerce/loyalty';
import type {Order} from './roomCalls';
import {useState,useSyncExternalStore} from 'react';
import {PhoneCall,X} from 'lucide-react';
import {bedding,cushions,dishes,drinks,status,type Bedding} from './roomCalls';
import type {Journey,Snapshot} from './journey';
import './roomPhone.css';

export function RoomPhone({world,state}:{world:Journey;state:Snapshot}){
 const [digits,setDigits]=useState(''),[connected,connect]=useState(false),[error,setError]=useState(false);
 const [food,meal]=useState(''),[drink,pour]=useState('');
 const close=()=>world.dial(false);
 const {book,busy:posting,error:problem}=useSyncExternalStore(counter.subscribe,counter.read);
 const stay=counter.own().find(f=>f.state==='in'&&f.room===state.roomId);
 const w=book&&stay&&wallet(book,stay.owner,stay);
 const busy=posting||world.timelineMinute!==undefined||!stay||!!state.dispatch&&state.dispatch.phase<4;
 async function call(order:Order){
  if(stay&&!busy&&await counter.act({type:'call1807',id:stay.id,room:stay.room,order}))close();
 }
 return <div className="room-call" role="dialog" aria-label="Điện thoại phòng" onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')close()}}>
  <header><PhoneCall size={17}/> {connected?'Lễ tân · 1807':'Điện thoại'} · {state.roomId}
   <button onClick={close} aria-label="Gác máy"><X size={16}/></button></header>
  {!connected?<form onSubmit={e=>{e.preventDefault();if(digits==='1807')connect(true);else setError(true)}}>
   <input autoFocus inputMode="numeric" aria-label="Số máy" placeholder="Nhập số máy" value={digits}
    onChange={e=>{setError(false);setDigits(e.target.value.replace(/\D/g,'').slice(0,4))}}/>
   {error&&<small role="alert">Gọi 1807 để gặp lễ tân.</small>}
   <div>{'123456789'.split('').map(n=><button type="button" key={n} onClick={()=>{setError(false);setDigits((digits+n).slice(0,4))}}>{n}</button>)}
    <button type="button" onClick={()=>setDigits(digits.slice(0,-1))}>Xóa</button>
    <button type="button" onClick={()=>setDigits((digits+'0').slice(0,4))}>0</button><button className="call-primary">Gọi</button></div>
   <button type="button" onClick={()=>connect(true)}>Gọi nhanh 1807</button>
  </form>:<>
   <b>Ẩm thực tại phòng</b>
   <div>{[dishes,drinks].map((menu,i)=><select key={i} aria-label={i?'Đồ uống':'Món ăn'} value={i?drink:food} onChange={e=>(i?pour:meal)(e.target.value)}>
    <option value="">{i?'Đồ uống':'Món ăn'}</option>{menu.map(item=><option key={item}>{item}</option>)}</select>)}</div>
   <button className="call-primary" disabled={busy||!(food||drink)} onClick={()=>call({kind:'meal',food,drink})}>Xác nhận đặt món</button>
   <button disabled={busy} onClick={()=>call({kind:'clean'})}>Gọi dọn phòng</button>
   {stay&&w&&(!w.has('tea')?<button disabled={busy||w.points<rewards.perks.tea.cost} onClick={()=>counter.act({type:'benefit',id:stay.id,perk:'tea'})}>Đổi trà chiều · {rewards.perks.tea.cost} điểm (có {w.points})</button>:
    w.freeAfternoonTea?<button data-call-tea disabled={busy} onClick={()=>call({kind:'meal',tea:true,food:'',drink:''})}>Giao trà chiều tại phòng · 0 đ</button>:<small>{w.teaInTransit?'Đang giao trà chiều':'Đã phục vụ trà chiều'}</small>)}
   {problem&&<small role="alert">{problem}</small>}
   {state.dispatch&&<small role="status">{status(state.dispatch)}</small>}
   <b>Chăn ga</b><div>{(Object.keys(bedding) as Bedding[]).map(k=><button key={k} aria-pressed={state.linen===k} onClick={()=>world.dressBed({linen:k})}>{k}</button>)}</div>
   <b>Gối</b><div>{cushions.map(k=><button key={k} aria-pressed={(state.cushion??'Standard')===k} onClick={()=>world.dressBed({cushion:k})}>{k}</button>)}</div>
  </>}
 </div>
}
