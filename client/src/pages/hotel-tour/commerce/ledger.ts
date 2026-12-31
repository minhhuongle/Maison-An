import {cycleMinutes,deliveryMinutes,discountFor,freeService,perkIds,rewards,wallet,type Benefit,type Claim,type Request1807} from './loyalty';
import {dishes,drinks,type Order as SuiteOrder} from '../roomCalls';
import {roomLevel} from '../building';
import {paRooms} from '../pa01';
import {available,roofSchedule} from '../roofCapacity';

// All wall-clock minutes are Asia/Ho_Chi_Minh civil minutes, like Workspace.minute.
// Rates are final VND. No relationship to the hotel's actual rate or tax configuration.
export const day=(at:number)=>Math.floor(at/1440);
export const iso=(d:number)=>new Date(d*86400000).toISOString().slice(0,10);
export const hh=(at:number)=>new Date(at*60000).toISOString().slice(11,16);
export const stamp=(at:number)=>iso(day(at))+' '+hh(at);
export const fmt=(v:number)=>v===0?'0':v.toLocaleString('vi-VN');
export const methods={cash:'Tiền mặt',card:'Thẻ',qr:'QR'};
export type Method=keyof typeof methods;
export type Pass='tea'|'pool'|'both';
export const tickets={tea:450000,pool:300000,both:650000};
export const rooms=paRooms.map(r=>({...r,price:roomLevel(r.floor)!.rate,max:r.dining?4:2,
  grade:r.vip?'VIP Corner':roomLevel(r.floor)!.name.split(' ')[0],view:r.side>0?'Sông':'Phố'}));
export const departments={room:'Phòng',tea:'Trà chiều',bar:'Bar',mini:'Minibar',pool:'Hồ bơi',other:'Khác',desk:'Lễ tân'};
type Dept=keyof typeof departments;
type Product={name:string;rate:number;dept:Dept;who:string};
export const products:Record<string,Product>={
 tea:{name:'Trà chiều và bánh',rate:450000,dept:'tea',who:'A47'},
 cake:{name:'Bánh ngọt',rate:95000,dept:'tea',who:'A47'},
 cocktail:{name:'Saigon Sunset Cocktail',rate:250000,dept:'bar',who:'Bar'},
 juice:{name:'Lemongrass Peach Tea',rate:125000,dept:'bar',who:'Bar'},
 mock:{name:'Tropical Mocktail',rate:165000,dept:'bar',who:'Bar'},
 coffee:{name:'Iced Espresso',rate:90000,dept:'bar',who:'Bar'},
 pool:{name:'Hồ bơi',rate:300000,dept:'pool',who:'Hồ bơi'},
 cabana:{name:'Cabana',rate:550000,dept:'pool',who:'Hồ bơi'},
 minibar:{name:'Nước trái cây minibar',rate:150000,dept:'mini',who:'A38'},
 water:{name:'Nước suối chào mừng',rate:0,dept:'mini',who:'A38'},
 dinner:{name:'Nhà hàng',rate:600000,dept:'other',who:'A43'},
 meal:{name:'Bữa ăn tại phòng',rate:350000,dept:'other',who:'A43'},
 laundry:{name:'Giặt là',rate:120000,dept:'other',who:'A38'},
 gym:{name:'Gym',rate:180000,dept:'other',who:'Gym'},
 spa:{name:'Spa',rate:800000,dept:'other',who:'Spa'}
};
type Kind='night'|'sale'|'deposit'|'payment'|'refund'|'discount'|'gift'|'event'|'arrival'|'departure'|'dispute';
export type Row={id:string;op:string;seq:number;at:number;day:number;shift:string;folio:string;stay:string;room:string;kind:Kind;
  label:string;amount:number;dept:Dept;by:string;method?:Method;ref?:string;status:string;tender?:number;item?:string;qty?:number};
export type Order={id:string;item:string;qty:number;total:number;label:string;post:boolean;paid?:string;included:boolean};
type Charge='advance'|'balance'|'order';
export type Intent={id:string;purpose:Charge;method:Method;amount:number;until:number;percent?:number;unknown?:boolean;token:string};
export type Stay={
 claims?:Claim[];calls?:Request1807[];
 id:string;owner:string;code:string;stay:string;in:number;out:number;room:string;rate:number;off:number;people:number;
 state:'hold'|'reserved'|'in'|'closed'|'cancelled'|'expired'|'ticket'|'used';
 until:number;ticket?:Pass;slot?:string;segments:{room:string;from:number;end?:number;card:string}[];
 payment?:Intent;order?:Order;inspection?:'asked'|'extra'|'verified';dispute?:string;invoice?:string;
 incident?:{id:string;approved?:string;moved?:boolean;gift?:string};percent:number;bags?:boolean;
};
export interface Book {
 // Local replay credits only, never a folio or payment on the management timeline.
 tourCredits?:Record<string,{owner:string;at:number;points:number}>;
 arrivals?:import('./arrivals').ArrivalDesk;
 schema:1;id:string;start:number;now:number;revision:number;seq:number;deposit:number;supportLimit:number;
 rooms:Record<string,'dirty'|'inspect'|'repair'>;folios:Stay[];rows:Row[];auto:boolean;legacy:boolean;
}
export type Actor={role:'guest'|'gm';id:string};
export function createBook(id:string,start:number,legacy=false):Book{
 return {schema:1,id,now:start,start,revision:0,seq:0,deposit:50,supportLimit:150000,rooms:{},folios:[],rows:[],auto:false,legacy};
}
export function requireThat(condition:unknown,reason='Thao tác không hợp lệ. Hãy kiểm tra lại bảng kê.'):asserts condition{
 if(!condition)throw Error(reason);
}
function integer(n:number,max=1e10){requireThat(Number.isSafeInteger(n)&&n>0&&n<=max,'Kiểm tra số lượng hoặc số tiền.');}
export const sum=(rows:Row[])=>rows.reduce((n,r)=>n+r.amount,0);
export const money=(r:Row)=>!!r.method;
export const revenue=(r:Row)=>['night','sale','discount'].includes(r.kind);
export const lines=(b:Book,f:Stay)=>b.rows.filter(r=>r.folio===f.id);
export const net=(b:Book,f:Stay)=>sum(lines(b,f).filter(money));
export const balance=(b:Book,f:Stay)=>sum(lines(b,f).filter(revenue))-net(b,f);
export const quote=(f:Stay)=>(f.out-f.in)*f.rate-f.off;
export const advanceDue=(b:Book,f:Stay,pct=f.percent)=>Math.max(0,Math.round(quote(f)*pct/100)-net(b,f));
export const cardValid=(b:Book,f:Stay)=>f.state==='in'&&b.now<f.out*1440+720;
export const live=(f:Stay)=>!['closed','cancelled','expired'].includes(f.state);
export const slotMinute=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
export const validPass=(b:Book,f:Stay)=>!!f.ticket&&f.state==='used'&&day(b.now)===f.in&&b.now%1440<slotMinute(f.slot!)+120;
export function canBook(b:Book,id:string,start:number,end:number,count:number,skip?:Stay){
 const r=rooms.find(x=>x.roomId===id);
 return !!r&&r.max>=count&&!b.rooms[id]&&!b.folios.some(f=>f!==skip&&live(f)&&f.room===id&&f.out>start&&end>f.in);
}
export function remaining(b:Book,kind:Pass,slot:string,skip?:Stay){
 const capacity=roofSchedule()[slot];
 if(!capacity)return 0;
 for(const f of b.folios)if(f!==skip&&live(f)&&f.ticket&&f.in===day(b.now)&&f.slot===slot){
  if(f.ticket!=='tea')capacity.pool+=f.people;
  if(f.ticket!=='pool')capacity.tea+=f.people;
 }
 return available(capacity,kind);
}
export function refundable(b:Book,r:Row){
 return r.amount+sum(b.rows.filter(x=>x.kind==='refund'&&x.ref===r.id));
}
// Rebuild FIFO allocations deterministically. Immediate sales have priority on their own receipt.
export function allocate(rows:Row[]){
 const alloc:{payment:string;line:string;amount:number;at:number;deposit:boolean}[]=[];
 const credits=rows.filter(x=>money(x)&&x.amount>0).map(r=>({r,left:r.amount+sum(rows.filter(z=>z.kind==='refund'&&z.ref===r.id))}));
 for(const line of rows.filter(r=>revenue(r)&&r.amount>0).sort((a,b)=>Number(!!b.ref)-Number(!!a.ref))){
  let left=line.amount+sum(rows.filter(x=>x.kind==='discount'&&x.ref===line.id));
  for(const c of [...credits].sort((a,b)=>Number(b.r.id===line.ref)-Number(a.r.id===line.ref))){
   const amount=Math.min(left,c.left);
   if(c.r.folio!==line.folio||amount<=0||c.r.item&&!rows.some(x=>x.ref===c.r.id&&revenue(x)))continue;
   alloc.push({payment:c.r.id,line:line.id,amount,at:Math.max(c.r.at,line.at),deposit:c.r.kind==='deposit'});
   left-=amount;c.left-=amount;
  }
 }
 return alloc;
}
export function post(b:Book,f:Stay,op:string,kind:Kind,label:string,amount=0,extra:Partial<Row>={}){
 requireThat(Number.isSafeInteger(amount)&&Math.abs(amount)<=1e10);
 const seq=++b.seq;
 const row:Row={id:'CT'+String(seq).padStart(5,'0'),seq,op,kind,label,amount,at:b.now,day:day(b.now),
  shift:hh(b.now)<'08:00'?'Đêm':hh(b.now)<'17:00'?'Ngày':'Tối',folio:f.id,stay:f.stay,room:f.room,
  dept:'desk',by:'A31',status:'Đã ghi',...extra};
 b.rows.push(row);return row.id;
}
export type Command=
 |{type:'reserve';room:string;start:number;end:number;people:number;ticket?:Pass;slot?:string}
 |{type:'auto';value:boolean}|{type:'policy';percent:number}|{type:'clean';room:string}
 |({id:string}&(
 |{type:'pay';purpose:Charge;method:Method;full?:boolean}
 |{type:'result';intent:string;outcome:'success'|'failed'|'cancel'|'unknown'|'verify';tender?:number}
 |{type:'benefit';perk:Benefit;pct?:number}
 |{type:'call1807';room:string;order:SuiteOrder}
 |{type:'order';item:string;qty:number;post:boolean;detail?:string}
 |{type:'refund'|'discount';ref:string;amount:number;reason:string}
 |{type:'assign'|'bags'|'cancel'|'serve'|'void'|'inspect'|'extra'|'accept'|'dispute'|'resolve'|'close'|'approve'|'move'|'gift'|'redeem'|'extend'}
 ));
export function validateHold(b:Book,f:Stay){
 if(f.ticket)requireThat(remaining(b,f.ticket,f.slot!,f)>=f.people&&day(b.now)===f.in,'Khung giờ không còn đủ chỗ.');
 else requireThat(canBook(b,f.room,f.in,f.out,f.people,f)&&quote(f)>0,'Phòng đang bị chặn. Liên hệ lễ tân để kiểm tra.');
}
// The dispatcher and manual housekeeping controls share the same two-step release.
export function serviceRoom(b:Book,room:string,op:string){
 const status=b.rooms[room];requireThat(status);
 if(status==='inspect')delete b.rooms[room];else b.rooms[room]='inspect';
 const prev=b.folios.slice().reverse().find(f=>f.segments.some(x=>x.room===room));
 if(prev)post(b,prev,op,'event',status==='inspect'?'Đạt nghiệm thu':'Chờ nghiệm thu',0,{room,by:status==='inspect'?'A37':status==='repair'?'A61':'A38'});
}
export function apply(b:Book,actor:Actor,op:string,c:Command){
 const gm=actor.role==='gm';
 const today=day(b.now);
 const director=['auto','clean','policy','refund','discount','approve','resolve'];
 requireThat(actor.id.trim()&&gm===director.includes(c.type),'Không có quyền thực hiện.');
 if(c.type==='auto'){b.auto=c.value;return;}
 if(c.type==='policy'){integer(c.percent,100);b.deposit=c.percent;return;}
 if(b.now%1440===1439)throw Error('Đã chốt đêm. Hãy sang ngày kế tiếp.');
 if(c.type==='clean'){
  serviceRoom(b,c.room,op);
  return;
 }
 if(c.type==='reserve'){
  integer(c.start);integer(c.end);integer(c.people,6);
  requireThat(c.start>=today&&c.start<c.end&&c.end-c.start<=30&&c.start<=today+365,'Kiểm tra ngày đến, ngày đi (1–30 đêm).');
  const n=String(b.folios.length+1).padStart(4,'0');
  const room=rooms.find(r=>r.roomId===c.room);
  if(c.ticket)requireThat(Object.prototype.hasOwnProperty.call(tickets,c.ticket)&&c.start===today&&c.end===today+1&&c.slot&&slotMinute(c.slot)>=b.now%1440&&
    (c.ticket!=='both'||slotMinute(c.slot)<=960),'Chọn khung giờ còn hiệu lực.');
  else requireThat(room,'Không có phòng này.');
  const f:Stay={id:'F'+n,owner:actor.id,stay:(c.ticket?'V':'S')+n,code:'AN-'+n,state:'hold',people:c.people,
   room:c.ticket?'':c.room,segments:[],percent:c.ticket?100:b.deposit,until:b.now+15,ticket:c.ticket,slot:c.slot,
   in:c.start,out:c.end,rate:c.ticket?tickets[c.ticket]*c.people:room!.price,off:0};
  validateHold(b,f);b.folios.push(f);post(b,f,op,'event','Giữ chỗ '+f.code);return f.id;
 }
 const f=b.folios.find(x=>x.id===c.id);
 requireThat(f&&(gm||actor.id===f.owner),'Không tìm thấy đặt chỗ trong phiên của bạn.');
 const rows=lines(b,f);
 // Only a visit owned by the running GM timeline can use a short stay.
 const shortStay=b.arrivals?.guests?.some(v=>v.id===actor.id&&v.folio===f.id);
 const log=(label:string,by='A31',ref?:string)=>post(b,f,op,'event',label,0,{by,ref});
 const idle=!f.payment&&!f.order&&!f.dispute;
 const pendingRoomCall=(f.calls?.at(-1)?.at??-Infinity)+deliveryMinutes>b.now;
 const booking=['hold','reserved'].includes(f.state);
 if(c.type==='result'){
  const p=f.payment;
  requireThat(p&&c.intent===p.id,'Giao dịch đã xử lý hoặc hết hạn.');
  requireThat(p.unknown?c.outcome==='verify':['success','unknown','failed','cancel'].includes(c.outcome),'Cần kiểm tra giao dịch cũ.');
  if(c.outcome==='unknown'){requireThat(p.method!=='cash');p.unknown=true;log('Chưa rõ kết quả','A31',p.id);return;}
  if(c.outcome==='failed'||c.outcome==='cancel'){log(c.outcome==='cancel'?'Hủy giao dịch':'Từ chối thẻ','A31',p.id);delete f.payment;return;}
  if(p.purpose==='advance')validateHold(b,f);
  if(p.method==='cash'){integer(c.tender!);requireThat(c.tender!>=p.amount,'Tiền mặt chưa đủ.');}
  if(p.purpose==='balance')requireThat(p.amount===balance(b,f)&&!f.dispute,'Cần kiểm tra số dư.');
  const order=p.purpose==='order'?f.order:undefined;
  const receipt=post(b,f,op,p.purpose==='advance'?'deposit':'payment',
    p.purpose==='advance'?(f.ticket?'Trả trước vé':p.percent===100?'Trả trước tiền phòng':'Đặt cọc'):order?'Thu ngay · '+order.label:'Tất toán',
    p.amount,{method:p.method,status:'Thành công',ref:p.id,tender:p.method==='cash'?c.tender:undefined,item:order?.item,
     dept:order?products[order.item].dept:'desk',by:order?products[order.item].who:'A31'});
  if(order)order.paid=receipt;
  if(p.purpose==='advance'){f.percent=p.percent??f.percent;f.state=f.ticket?'ticket':'reserved';}
  delete f.payment;return;
 }
 requireThat(!f.payment,'Hãy kết thúc giao dịch đang chờ.');
 switch(c.type){
 case 'pay':{
  requireThat(Object.prototype.hasOwnProperty.call(methods,c.method));
  let amount=0;
  if(c.purpose==='advance'){
   requireThat(booking);validateHold(b,f);
   amount=advanceDue(b,f,c.full?100:f.percent);
  }else if(c.purpose==='order'){
   requireThat(f.order&&!f.order.post&&!f.order.paid);amount=f.order.total;
  }else{
   requireThat(c.purpose==='balance'&&f.inspection==='verified'&&f.state==='in'&&idle);
   amount=balance(b,f);
  }
  integer(amount);
  const id=post(b,f,op,'event','Chờ xác nhận · '+methods[c.method],0,{status:'Chờ'});
  f.payment={id,amount,percent:c.full?100:f.percent,method:c.method,purpose:c.purpose,until:b.now+5,token:crypto.randomUUID()};
  break;
 }
 case 'bags':requireThat(f.state==='reserved');f.bags=true;log('Đã gửi hành lý');break;
 case 'assign':
  requireThat(!b.folios.some(g=>g.owner===f.owner&&(g.state==='in'||validPass(b,g))),'Hãy kết thúc lượt hiện tại.');
  requireThat(f.state==='reserved'&&idle&&!advanceDue(b,f),'Cần xác nhận tiền ứng trước.');
  requireThat(today===f.in&&(shortStay||b.now>=f.in*1440+840),'Chưa đến giờ nhận phòng hoặc đã hết kỳ ở.');
  validateHold(b,f);
  requireThat(!b.folios.some(g=>g.room===f.room&&g.state==='in'),'Khách trước chưa trả phòng.');
  f.state='in';
  f.segments.push({room:f.room,from:b.now,card:post(b,f,op,'arrival','Nhận phòng · giao thẻ')});break;
 case 'redeem':
  requireThat(!b.folios.some(g=>g.owner===f.owner&&(g.state==='in'||validPass(b,g)))&&f.state==='ticket'&&f.ticket&&day(b.now)===f.in&&b.now%1440>=slotMinute(f.slot!)&&b.now%1440<slotMinute(f.slot!)+120&&!advanceDue(b,f),'Vé chưa đến giờ, hết hạn hoặc đã sử dụng.');
  f.state='used';post(b,f,op,'sale','Kiểm vé · '+({pool:'Hồ bơi',tea:'Trà chiều',both:'Vé gói'})[f.ticket],quote(f),{dept:f.ticket==='pool'?'pool':'tea',status:'Đã thanh toán',qty:f.people});break;
 case 'cancel':
  requireThat((booking||f.state==='ticket')&&idle);f.state='cancelled';log('Hủy đặt chỗ · đối chiếu tiền ứng');break;
 case 'extend':
  requireThat(idle&&f.state==='in'&&!f.inspection&&today===f.out&&canBook(b,f.room,f.out,f.out+1,f.people,f));
  f.out++;log('Gia hạn một đêm');break;
 case 'benefit':{
  requireThat(!gm&&!f.ticket&&idle&&!f.inspection&&!shortStay,'Đặc quyền chỉ dành cho khách lưu trú.');
  const w=wallet(b,f.owner,f);
  requireThat(!w.has(c.perk),'Đã đổi đặc quyền này trong kỳ lưu trú.');
  if(c.perk==='room'){
   const option=rewards.room.find(t=>t.pct===c.pct);
   requireThat(option&&w.points>=option.cost,'Không đủ điểm hoặc mức giảm không hợp lệ.');
   const discount=discountFor(f,option.pct);
   requireThat((f.state==='hold'||f.state==='reserved'||cardValid(b,f))&&!f.off&&!rows.some(r=>r.kind==='night')&&net(b,f)<=quote(f)-discount,
    'Chỉ đổi trước khi chốt đêm và khi số tiền đã ứng không vượt giá mới.');
   f.off=discount;
   (f.claims??=[]).push({perk:'room',at:b.now,discount,nights:f.out-f.in,cost:option.cost});
   log('Giảm '+option.pct+'% tiền phòng · '+option.cost+' điểm');
  }else{
   requireThat(cardValid(b,f)&&perkIds.includes(c.perk),'Cần nhận phòng trước khi đổi dịch vụ.');
   const {label,cost}=rewards.perks[c.perk];
   requireThat(w.points>=cost,'Chưa đủ điểm.');
   (f.claims??=[]).push({perk:c.perk,at:b.now,cost});
   log('Đổi '+label+' · '+cost+' điểm');
  }
  break;
 }
 case 'call1807':{
  requireThat(!gm&&cardValid(b,f)&&f.room===c.room&&!f.inspection&&idle&& !shortStay,'Kiểm tra thẻ phòng và giao dịch đang mở.');
  const previous=f.calls?.at(-1);
  requireThat(!previous||b.now-previous.at>=cycleMinutes,'Nhân viên đang phục vụ.');
  requireThat(!f.calls?.some(job=>job.id===op),'Đơn đã ghi nhận.');
  const order=c.order;
  if(order.kind==='meal'){
   if(order.tea)requireThat(wallet(b,f.owner,f).freeAfternoonTea,'Cần đổi trà chiều trước khi gọi.');
   else requireThat((order.food||order.drink)&&(!order.food||dishes.includes(order.food))&&(!order.drink||drinks.includes(order.drink)));
  }else requireThat(order.kind==='clean');
  (f.calls??=[]).push({at:b.now,room:f.room,id:op,order:order.kind==='meal'&&order.tea?
   {kind:'meal',tea:true,food:'Bánh ngọt',drink:'Trà sen'}:order});
  log('1807 · '+(order.kind==='clean'?'Dọn phòng':order.tea?'Trà chiều tại phòng · 0 đ':[order.food,order.drink].filter(Boolean).join(' · ')));
  break;
 }
 case 'order':{
  requireThat(idle&&!f.inspection&&Object.prototype.hasOwnProperty.call(products,c.item));integer(c.qty,10);
  const p=products[c.item];
  requireThat(cardValid(b,f)||validPass(b,f)&&!c.post&&(f.ticket==='both'?['tea','pool','bar'].includes(p.dept):
   f.ticket==='tea'?p.dept==='tea':['pool','bar'].includes(p.dept)),'Quyền dịch vụ không phù hợp.');
  const perk=freeService(b,f,c.item);
  if(perk)requireThat(c.qty===1,'Mỗi đặc quyền áp dụng cho một lượt.');
  const included=perk||c.item==='pool'&&!!f.ticket || c.item==='tea'&&!!f.ticket&&!rows.some(r=>r.item==='tea'&&r.kind==='sale');
  if(included)requireThat(c.qty<=f.people,'Vượt số khách trong gói.');
  const total=included?0:c.qty*p.rate;
  const label=(c.detail||p.name).slice(0,100);
  f.order={id:post(b,f,op,'event','Đặt · '+label,0,{dept:p.dept,by:p.who,status:'Chưa giao'}),qty:c.qty,
   total,label,item:c.item,included,post:c.post};break;
 }
 case 'void':requireThat(f.order);log('Hủy món · '+f.order.label,'A31',f.order.id);delete f.order;break;
 case 'serve':{
  const o=f.order;
  requireThat(o&&(o.post||o.paid||!o.total),'Chưa thanh toán.');
  const p=products[o.item];
  post(b,f,op,'sale',o.label,o.total,{ref:o.paid??o.id,dept:p.dept,qty:o.qty,by:p.who,item:o.item,
   status:freeService(b,f,o.item)?'Đặc quyền':o.included?'Trong gói':!o.total?'Miễn phí':o.post?'Ghi phòng':'Đã thanh toán'});
  delete f.order;break;
 }
 case 'approve':
  requireThat(f.incident&&!f.incident.approved&&f.state==='in'&&b.supportLimit>=120000&&canBook(b,'406',today,f.out,f.people,f)&&remaining(b,'tea','14:00')>=f.people,'Không đủ hạn mức, phòng hoặc bàn trà.');
  f.incident.approved=actor.id;log('Duyệt đổi phòng và tặng trà',actor.id,f.incident.id);break;
 case 'move':
  requireThat(idle&&!pendingRoomCall&&f.state==='in'&&f.incident?.approved&&!f.incident.moved&&f.room==='405'&&today<f.out&&b.supportLimit>=120000&&canBook(b,'406',today,f.out,f.people,f)&&remaining(b,'tea','14:00')>=f.people,'Cần duyệt và kiểm tra phòng 406.');
  f.segments.at(-1)!.end=b.now;b.rooms[f.room]='repair';f.room='406';f.incident.moved=true;
  f.segments.push({room:f.room,from:b.now,card:log('Khách đồng ý · thu thẻ 405 → giao thẻ 406','A31',f.incident.id)});break;
 case 'gift':
  requireThat(f.incident?.moved&&!f.incident.gift&&f.state==='in'&&b.supportLimit>=120000&&remaining(b,'tea','14:00')>=f.people);
  f.incident.gift=post(b,f,op,'gift','Trà hỗ trợ · duyệt bởi '+f.incident.approved,120000,{dept:'tea',ref:f.incident.id,by:'A47',status:'Tặng'});break;
 case 'inspect':
  requireThat(!pendingRoomCall,'Vui lòng đợi nhân viên hoàn thành đơn 1807.');
  requireThat(f.state==='in'&&idle&&!f.inspection&&(shortStay||today>=day(f.segments[0].from)+1),'Chỉ quyết toán sau đêm đầu tiên.');
  if(shortStay&&today===f.in&&!rows.some(r=>r.kind==='night'))
   post(b,f,op+'-day','night','Lưu trú trong ngày '+iso(today),quote(f),{dept:'room',by:'A07',status:'Ghi phòng'});
  f.inspection='asked';log('Buồng phòng nhận yêu cầu');break;
 case 'extra':
  requireThat(f.inspection==='asked'&&!rows.some(r=>r.item==='minibar'&&r.kind==='sale'),'Minibar đã ghi nhận.');
  f.inspection='extra';log('Kiểm đếm minibar · thêm 1 nước trái cây','A38');break;
 case 'accept':
  requireThat(!f.dispute&&(f.inspection==='asked'||f.inspection==='extra'));
  if(f.inspection==='extra')post(b,f,op,'sale','Minibar · khách xác nhận',products.minibar.rate,{dept:'mini',by:'A38',qty:1,item:'minibar',status:'Ghi phòng'});
  f.inspection='verified';log('Chốt kiểm kê','A38');break;
 case 'dispute':requireThat(f.state==='in'&&!f.dispute);f.dispute=post(b,f,op,'dispute','Yêu cầu đối soát');break;
 case 'resolve':requireThat(f.dispute);log('Đã kiểm tra · giữ nguyên bảng kê',actor.id,f.dispute);delete f.dispute;break;
 case 'close':
  requireThat(idle&&f.state==='in'&&f.inspection==='verified'&&balance(b,f)===0,'Còn tiền, tranh chấp hoặc dịch vụ chưa xử lý.');
  f.state='closed';f.segments.at(-1)!.end=b.now;b.rooms[f.room]='dirty';f.invoice=post(b,f,op,'departure','Trả phòng · thu thẻ và trả hành lý');break;
 case 'refund':case 'discount':{
  integer(c.amount);requireThat(c.reason.trim().length>=3&&f.state!=='closed','Nhập lý do hoặc kiểm tra sổ đã đóng.');
  const r=rows.find(x=>x.id===c.ref);
  requireThat(r);
  const extra={by:actor.id,ref:r.id,dept:r.dept,status:'Đã duyệt'};
  if(c.type==='refund'){
   requireThat((f.state!=='in'||f.inspection==='verified'||rows.some(x=>x.kind==='discount'))&&r.method&&c.amount<=refundable(b,r)&&c.amount<=-balance(b,f)&&!f.order,'Hoàn vượt tiền gốc hoặc số ứng dư.');
   post(b,f,op,'refund',c.reason,-c.amount,{...extra,method:r.method});
   if(f.state==='reserved'&&advanceDue(b,f)>0)log('Cần bổ sung tiền ứng');
  }else{
   requireThat(revenue(r)&&c.amount<=r.amount+sum(rows.filter(x=>x.kind==='discount'&&x.ref===r.id)),'Giảm vượt dòng gốc.');
   post(b,f,op,'discount',c.reason,-c.amount,extra);
  }
 }
 }
}
