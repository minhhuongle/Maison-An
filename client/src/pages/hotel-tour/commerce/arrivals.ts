import {isRfOpen} from '../hotelHours';
import {hubs,transfer,terminals,recycleAgent,MAX_ACTIVE_WORLD_AGENTS,type Transfer,type Hub} from '../transit';
import type {Inventory} from '../roomLedger';
import {apply,balance,canBook,day,fmt,hh,post,remaining,rooms,serviceRoom,slotMinute,tickets,validPass,
 type Book,type Command} from './ledger';
import {advanceBook} from './settlement';

import {bookCar,type Dispatch} from '../hospitalityRoutes';
export type Phase='enter'|'line'|'consult'|'offer'|'early'|'return'|'waitLift'|'escort'|'ride'|'hall'|'deliver'|'stay'|'outHall'|'down'|'checkoutLine'|'teaWalk'|'teaServe'|'teaSit'|'exit'
 |'checkout'|'verify'|'release'|'collect'|'linen'|'clean'|'inspect'|'teaReturn'|'stroll'|'overflow'|'welcome'|'farewell';
export type Visit={
 curb?:number;hub?:Hub;excursion?:{slot:number;start:number;wedding:boolean};
 id:string;name:string;people:number;phase:Phase;since:number;due:number;room?:string;slot?:string;folio?:string;
 reason?:string;actor:string;line:string;outfit?:'casual'|'formal'|'resort'|'afternoon';bell?:number;position?:number;bay?:number;
 stairs?:boolean;rest?:{bed?:number;isOccupied:boolean;preloaded:boolean};walkSide?:number;solo?:boolean;
};
export type ArrivalDesk={
 motorcade?:Dispatch[];transfers?:Transfer[];nextTransfer?:number;tripCount?:number;
 seed:number;serial:number;next:number;current?:Visit;queue:Visit[];cleaning?:Visit;turnovers:Visit[];
 guests?:Visit[];bells?:Visit[];liftUntil?:number;lastBell?:number;lastSpawn?:number;
 journal:{at:number;name:string;actor:string;line:string;id:string}[];
};
export type Conditions={transit?:boolean;stock:Inventory;busy:string[];blocked:boolean;lift:boolean;linen:boolean;tea:boolean};
const names=['Minh Anh','Hà My','Quốc Bảo','Trúc Linh','Tuấn Kiệt','Hoàng Duy','Ngọc Hân','Thanh Tùng','Bích Ngọc','Thiên An','Đức Minh','Khánh Vy'];
export const atCounter=(v:Visit)=>['consult','offer','return','checkout','verify','release'].includes(v.phase);
export const inLine=(v:Visit)=>v.phase==='line'||v.phase==='checkoutLine';
export const checkedIn=(v:Visit)=>['stay','deliver','hall','ride','escort','waitLift'].includes(v.phase);
export const guests=(d?:ArrivalDesk)=>d?.guests??(d?.current?[d.current]:[]);
const capacity=10, minimum=6, occupiedTarget=5;
const daytime=(minute:number)=>minute>=360&&minute<1320;
const staying=(list:Visit[])=>list.filter(v=>v.phase==='stay').length;
export function greeting(list:Visit[],now:number):Visit|undefined{
 const visitor=list.find(v=>{
  if(v.curb!==undefined&&v.phase==='enter')return now===v.curb+5;
  if(v.curb!==undefined&&v.phase==='exit')return now===v.curb-2;
  const age=now-v.since;
  if(v.phase==='enter')return age===(v.walkSide?3:1);
  return v.phase==='exit'&&age===v.due-v.since-3;
 });
 if(!visitor)return;
 const entering=visitor.phase==='enter';
 return {...visitor,id:'greeter-'+visitor.id,phase:entering?'welcome':'farewell',since:now,actor:'Bellboy',
  line:entering?'Kính chào quý khách đến với Aurelia Grand Saigon!':'Cảm ơn quý khách. Hẹn gặp lại!'};
}
function draw(d:ArrivalDesk,n:number){
 d.seed=(Math.imul(1664525,d.seed)+1013904223)>>>0;
 return Math.floor(d.seed/4294967296*n);
}
function log(d:ArrivalDesk,v:Visit,at:number,actor:string,line:string){
 v.actor=actor;v.line=line;
 d.journal.push({at,actor,line,name:v.name,id:v.id});
 if(d.journal.length>60)d.journal.shift();
}
function vacant(b:Book,c:Conditions,room:string,count:number){
 const today=day(b.now);
 return !['405','406'].includes(room)&&
  (c.stock.nights[today]?.[room]?.state??'available')==='available'&&
  !b.folios.some(f=>f.room===room&&f.state==='in')&&canBook(b,room,today,today+1,count);
}
function slot(b:Book,people:number){
 return ['14:00','15:00','16:00','17:00'].find(t=>{
  const wait=slotMinute(t)-b.now%1440;
  return wait>=3&&wait<=70&&remaining(b,'tea',t)>=people;
 });
}
function stayEnd(b:Book,d:ArrivalDesk){
 let due=b.now+23+draw(d,23);
 const tomorrow=(day(b.now)+1)*1440;
 if(due>=tomorrow-120)due=tomorrow+390+draw(d,90);
 else if(due%1440<390)due=tomorrow-1440+390+draw(d,90);
 while(guests(d).some(g=>g.phase==='stay'&&Math.abs(g.due-due)<3))due+=3;
 return due;
}
function book(b:Book,v:Visit){
 const actor={role:'guest' as const,id:v.id};
 const act=(cmd:Command)=>apply(b,actor,v.id+'-'+b.now+'-'+cmd.type,cmd);
 const start=day(b.now);
 const id=act({type:'reserve',room:v.room??'',start,end:start+1,people:v.people,ticket:v.slot?'tea':undefined,slot:v.slot});
 const f=b.folios.find(x=>x.id===id)!;
 v.folio=f.id;
 act({type:'pay',id:f.id,purpose:'advance',full:true,method:'card'});
 act({type:'result',id:f.id,intent:f.payment!.id,outcome:'success'});
 return f;
}
function chooseRoom(b:Book,d:ArrivalDesk,c:Conditions,people:number){
 const available=rooms.filter(r=>vacant(b,c,r.roomId,people));
 if(!available.length)return;
 const counts:Record<number,number>=Object.fromEntries(rooms.map(r=>[r.floor,0]));
 for(const v of guests(d))if(v.room&&checkedIn(v)){
  const room=rooms.find(r=>r.roomId===v.room);
  if(room)counts[room.floor]++;
 }
 const least=Math.min(...available.map(r=>counts[r.floor]));
 const pool=available.filter(r=>counts[r.floor]===least);
 return pool[draw(d,pool.length)];
}
function rest(d:ArrivalDesk,v:Visit,preloaded=false){
 const room=rooms.find(r=>r.roomId===v.room);
 if(!room)return;
 const beds=room.bed==='Twin'?[0,1]:[0];
 const free=beds.filter(i=>!guests(d).some(g=>g!==v&&g.room===v.room&&g.rest?.isOccupied&&g.rest.bed===i));
 const bed=free.length&&(preloaded||draw(d,100)<80)?free[draw(d,free.length)]:undefined;
 v.rest={bed,isOccupied:bed!==undefined,preloaded};
}
// Terminal dispatches are part of the same timeline and transaction as the front desk.
function connections(b:Book,d:ArrivalDesk){
 const now=b.now;
 const pending=d.transfers=(d.transfers??[]).filter(t=>!recycleAgent(t,now));
 for(const t of pending)if(!t.returning&&now>t.end+12){
  Object.assign(t,transfer(t.id,t.name,t.people,t.hub,now,true));
 }
 if(now<(d.nextTransfer??now))return;
 d.nextTransfer=now+(6-now%6);
 if(now%6!==0)return;
 if(now%1440<330||now%1440>=1290||pending.length+capacity+9>=MAX_ACTIVE_WORLD_AGENTS||
    pending.filter(t=>!t.returning).length>=5)return;
 const n=d.tripCount=(d.tripCount??0)+1;
 const hub=hubs[Math.floor((now-330)/6)%3],name=names[(n*5)%names.length];
 const t=transfer('hub-'+n,name,n%3===0?2:1,hub,now);
 pending.push(t);
 d.journal.push({id:t.id,name,at:now,actor:terminals[hub].name,line:'Đón '+name+' · xe '+(t.car+1)+' đến Aurelia Grand Saigon lúc '+hh(t.end)});
 if(d.journal.length>60)d.journal.shift();
}
function arrive(b:Book,d:ArrivalDesk,c:Conditions,mode:'seed'|'desk'|'direct'|'walk'){
 const list=guests(d);
 const inbound=c.transit&&(mode==='direct'||mode==='walk')?d.transfers?.find(t=>!t.returning&&t.end<=b.now):undefined;
 const people=inbound?.people??(draw(d,4)===0?2:1);
 const initial=mode==='seed'?chooseRoom(b,d,c,people):undefined;
 if(mode==='seed'&&!initial)return;
 const walker=mode==='walk'&&!inbound;
 const rent=!walker||draw(d,100)<90;
 const tea=!rent&&c.tea&&!list.some(v=>v.slot)&&slot(b,people);
 const choices=names.filter(n=>!list.some(v=>v.name===n));
 const v:Visit={id:'walk-'+(++d.serial),name:choices[draw(d,choices.length)]??'Khách',people,
  phase:'enter',since:b.now,due:b.now+(walker?8:5),actor:'',line:'',slot:tea||undefined,
  walkSide:walker?(draw(d,2)?1:-1):undefined,
  outfit:(['casual','formal','resort','afternoon'] as const)[draw(d,4)]};
 if(inbound){
  d.transfers=d.transfers!.filter(t=>t!==inbound);
  v.name=inbound.name;v.id=inbound.id;v.hub=inbound.hub;
  v.curb=bookCar(d.motorcade??=[],b.now+4,v.id,inbound.car,false);
  v.due=v.curb+8;
  v.outfit=inbound.hub==='airport'?'formal':'resort';
 }
 list.push(v);
 if(initial){
  v.room=initial.roomId;
  const f=book(b,v);
  apply(b,{role:'guest',id:v.id},v.id+'-opening',{type:'assign',id:f.id});
  v.phase='stay';v.due=stayEnd(b,d);
  rest(d,v,true);
  log(d,v,b.now,'Lễ tân','Khách đang nghỉ tại phòng '+f.room+'.');
 }else if(mode==='desk'&&!c.busy.includes('A33')){
  v.phase='consult';v.due=b.now+1;
  log(d,v,b.now,'Lễ tân','Chào '+v.name+'! Em kiểm tra phòng trống cho quý khách.');
 }else if(!rent&&!tea){
  v.phase='stroll';v.due=b.now+4;
 }else{
  log(d,v,b.now,v.name,tea?'Chào anh chị, tôi muốn dùng trà chiều.':'Xin chào, tôi muốn thuê phòng cho '+people+' khách.');
 }
 // One hotel minute takes two seconds at normal speed.
 if(!initial){d.lastSpawn=b.now;d.next=b.now+2+draw(d,3);}
}
function dispatch(b:Book,d:ArrivalDesk,c:Conditions,v:Visit){
 const now=b.now,m=now%1440,today=day(now),list=guests(d);
 const f=b.folios.find(x=>x.id===v.folio&&x.owner===v.id);
 const act=(cmd:Command)=>apply(b,{role:'guest',id:v.id},v.id+'-'+now+'-'+cmd.type,cmd);
 const step=(phase:Phase,minutes:number,actor:string,line:string)=>{
  v.phase=phase;v.since=now;v.due=now+minutes;delete v.reason;
  if(phase==='exit'&&v.hub){
   const jobs=d.motorcade??=[];
   v.curb=bookCar(jobs,now+6,v.id,0,true);v.due=v.curb+6;
   jobs[jobs.length-1].car=transfer(v.id,v.name,v.people,v.hub,v.due,true).car;
  }
  log(d,v,now,actor,line);
 };
 const wait=(reason:string)=>{
  if(v.reason!==reason)log(d,v,now,'Điều phối',reason);
  v.reason=reason;v.due=now+1;
 };
 const leave=(line:string)=>step('exit',7,'Lễ tân',line);
 const busy=(id:string)=>c.busy.includes(id);
 const blocked=()=>c.blocked||c.lift||(d.liftUntil??0)>now;
 const decline=()=>leave('Rất tiếc, hiện chưa có chỗ phù hợp. Hẹn gặp lại quý khách.');
 if(v.phase==='exit'||v.phase==='stroll'){
  if(v.hub){
   const trip=transfer(v.id,v.name,v.people,v.hub,now,true);
   (d.transfers??=[]).push(trip);
   log(d,v,now,'Điều phối','Xe '+(trip.car+1)+' đưa khách về '+terminals[v.hub].name);
  }
  list.splice(list.indexOf(v),1);return;}
 if(v.phase==='enter'||v.phase==='down'||v.phase==='overflow'){
  if(list.filter(inLine).length>=5){
   if(v.phase!=='overflow')step('overflow',1,'Điều phối','Mời quý khách chờ tại sảnh.');
   v.due=now+1;return;
  }
  const out=!!f;
  step(out?'checkoutLine':'line',1,v.name,out?'Tôi muốn trả phòng '+v.room+', nhờ anh chị kiểm tra giúp.':'Xin chào, đến lượt tôi chưa ạ?');return;
 }
 if(inLine(v)){
  const row=list.filter(inLine).sort((a,b)=>a.since-b.since);
  if(row[0]!==v||list.some(atCounter)||busy('A33')){
   if(!f&&now-v.since>=18)return decline();
   return wait('Mời quý khách xếp hàng, chúng tôi sẽ phục vụ ngay.');
  }
  if(v.phase==='checkoutLine'){step('checkout',1,'Lễ tân','Em xin nhận thẻ và kiểm tra hóa đơn giúp quý khách.');return;}
  step('consult',1,'Lễ tân','Chào '+v.name+'! Em kiểm tra '+(v.slot?'bàn trà':'phòng trống')+' cho quý khách.');return;
 }
 if(v.phase==='consult'||v.phase==='offer'){
  if(m>=1320)return decline();
  if(busy('A33'))return wait('Lễ tân đang đối chiếu thông tin.');
  if(v.phase==='consult'){
   if(v.slot)v.slot=c.tea?slot(b,v.people):undefined;
   if(!v.slot){
    const chosen=chooseRoom(b,d,c,v.people);
    if(chosen)v.room=chosen.roomId;
    else if(c.tea&&!list.some(g=>g.slot))v.slot=slot(b,v.people);
   }
   const r=rooms.find(x=>x.roomId===v.room);
   if(!r&&!v.slot)return decline();
   step('offer',1,'Lễ tân',r?'Em đề xuất phòng '+r.grade+' '+r.roomId+', giá '+fmt(r.price)+' đồng.':
    'Mời quý khách dùng trà lúc '+v.slot+', giá '+fmt(tickets.tea)+' đồng mỗi khách.');return;
  }
  if(v.room&&!vacant(b,c,v.room,v.people)||v.slot&&(!c.tea||slotMinute(v.slot)<m||remaining(b,'tea',v.slot)<v.people))return decline();
  const stay=book(b,v);
  if(v.slot){step('teaWalk',Math.max(2,slotMinute(v.slot)-m),'Lễ tân',stay.code+' · Đã giữ bàn lúc '+v.slot+' trên sân thượng.');return;}
  step('return',0,v.name,'Tôi đồng ý nhận phòng '+stay.room+'. Cảm ơn anh chị!');return;
 }
 if(!f){list.splice(list.indexOf(v),1);return;}
 const id=f.id;
 switch(v.phase){
 case 'early':step('return',1,'Lễ tân','Chào mừng quý khách trở lại.');return;
 case 'return':
  if(f.state!=='reserved'||today!==f.in){
   if(f.state==='reserved')act({type:'cancel',id});
   leave('Đã quá ngày nhận phòng, vui lòng đối soát '+f.code+'.');return;
  }
  if(busy('A33')||b.rooms[f.room]||b.folios.some(g=>g!==f&&g.state==='in'&&g.room===f.room))
   return wait('Chờ lễ tân xác nhận phòng sạch '+f.room);
  act({type:'assign',id});
  v.bay=Array.from({length:capacity},(_,i)=>i).find(i=>!list.some(g=>g.bay===i));
  step('waitLift',1,'Lễ tân','Đây là thẻ phòng '+f.room+'. Mời quý khách sang sảnh thang máy.');return;
 case 'waitLift':{
  const free=(d.lastBell===1?[2,1]:[1,2]).find(i=>!list.some(g=>g.bell===i)&&!d.bells?.some(r=>r.bell===i));
  if(c.blocked)return wait('Mời quý khách chờ tại sảnh thang máy.');
  if(!free||busy('A35')){
   v.solo=true;
   step('escort',1,v.name,'Cảm ơn, tôi có thể tự lên phòng '+f.room+'.');return;
  }
  d.lastBell=v.bell=free;
  step('escort',3,'Bellboy','Em xin mang hành lý lên phòng '+f.room+'. Mời quý khách theo em.');return;
 }
 case 'escort':
  if(blocked()||v.bell&&busy('A35'))return wait('Đợi thang máy và lối đi thông thoáng.');
  d.liftUntil=now+2;
  step('ride',2,v.solo?v.name:'Bellboy',v.solo?'Tôi lên tầng '+f.room[0]+'.':'Phòng trà và hồ bơi nằm trên sân thượng ạ.');return;
 case 'ride':delete v.bay;step('hall',5,v.solo?v.name:'Bellboy','Phòng '+f.room+' ở ngay phía trước ạ.');return;
 case 'hall':
  if(v.solo){
   if(c.blocked)return wait('Chờ mở lối đi.');
   step('deliver',2,v.name,'Đây là phòng '+f.room+' của tôi.');return;
  }
  if(c.blocked||busy('A35'))return wait('Chờ mở lối giao hành lý.');
  post(b,f,v.id+'-deliver','event','Giao hành lý tận phòng '+f.room,0,{by:'A35'});
  step('deliver',3,'Bellboy','Em đã mang hành lý đến phòng '+f.room+'. Chúc quý khách nghỉ ngơi vui vẻ!');return;
 case 'deliver':
  if(v.bell)(d.bells??=[]).push({...v,since:now,due:now+7});
  delete v.bell;
  rest(d,v);
  step('stay',stayEnd(b,d)-now,v.name,v.solo?'Phòng đẹp lắm!':'Cảm ơn em, phòng đẹp lắm!');return;
 case 'stay':
  if(m<390||m>=1320){v.due=today*1440+390+(m>=1320?1440:0)+draw(d,45);return;}
  if(staying(list)<=occupiedTarget){
   v.due=now+3;return;
  }
  if(v.rest)v.rest.isOccupied=false;
  step('outHall',5,v.name,'Tôi xuống sảnh trả phòng.');return;
 case 'outHall':
  if(!c.blocked&&v.room?.startsWith('4')&&(blocked()||Number(v.room.slice(-1))%2===1)){
   v.stairs=true;step('down',23,v.name,'Tôi đi cầu thang bộ xuống sảnh trả phòng.');return;
  }
  if(blocked())return wait('Đang chờ thang xuống sảnh.');
  d.liftUntil=now+2;step('down',4,v.name,'Xin phép xuống tầng một.');return;
 case 'teaWalk':
  if(today!==f.in||m>=slotMinute(f.slot!)+120){
   if(f.state==='ticket')act({type:'cancel',id});
   leave('Vé đã quá hạn, mời quý khách kiểm tra tại quầy.');return;
  }
  if(busy('A47')||blocked()||!c.tea)return wait('Đợi nhân viên phòng trà và lối lên sân thượng.');
  act({type:'redeem',id});act({type:'order',id,item:'tea',qty:v.people,post:false});
  step('teaServe',5,'Phòng trà','Mời quý khách vào bàn. Em sẽ mang trà và bánh ra ngay.');return;
 case 'teaServe':
  if(!validPass(b,f)){if(f.order)act({type:'void',id});leave('Vé đã hết hạn, cần kiểm tra dịch vụ.');return;}
  if(busy('A47')||!c.tea)return wait('Đợi nhân viên phục vụ trà.');
  act({type:'serve',id});
  step('teaSit',26+draw(d,20),'Phòng trà','Trà đã sẵn sàng, chúc quý khách ngon miệng!');return;
 case 'teaSit':step('teaReturn',5,v.name,'Cảm ơn, trà rất ngon. Hẹn gặp lại!');return;
 case 'teaReturn':
  if(blocked())return wait('Đang chờ thang xuống sảnh.');
  d.liftUntil=now+2;
  step('exit',9,v.name,'Hẹn gặp lại anh chị!');return;
 case 'checkout':
  if(busy('A33'))return wait('Khách đang chờ lễ tân làm thủ tục trả phòng.');
  act({type:'inspect',id});
  step('verify',1,'Lễ tân','Nhờ buồng phòng kiểm kê phòng '+f.room+' trước khi trả.');return;
 case 'verify':
  if(busy('A38')||c.blocked)return wait('Đợi nhân viên kiểm kê phòng '+f.room+'.');
  act({type:'accept',id});step('release',0,'Lễ tân','Em đã kiểm tra bảng kê phòng '+f.room+'. Quý khách đã trả trước.');return;
 case 'release':
  if(balance(b,f)!==0||f.dispute||f.payment)return wait('Cần đối soát số dư '+f.code+' trước khi trả phòng.');
  if(busy('A33'))return wait('Chờ lễ tân nhận thẻ phòng.');
  act({type:'close',id});
  d.turnovers.push({...v,id:v.id+'-clean',phase:'collect',actor:'Lễ tân',line:'Đã giao dọn phòng '+f.room});
  leave('Đã tất toán phòng '+f.room+'. Cảm ơn quý khách và hẹn gặp lại!');return;
 }
}
// A room attendant takes one room at a time. The front desk remains free to receive guests.
function turnover(b:Book,d:ArrivalDesk,c:Conditions){
 const v=d.cleaning??=d.turnovers.shift();
 if(!v||!v.room||v.due>b.now)return;
 const room=v.room,status=b.rooms[room];
 const last=b.folios.slice().reverse().find(f=>f.segments.some(segment=>segment.room===room));
 if(!status||status==='repair'||!last||last.id!==v.folio||last.state!=='closed'){
  delete d.cleaning;return;
 }
 const id=status==='dirty'?'A38':'A37';
 if(c.busy.includes(id)||c.blocked||!c.linen){
  if(!v.reason)log(d,v,b.now,'Điều phối','Chờ nhân viên, lối đi và đồ vải sạch · '+room);
  v.reason=v.line;v.due=b.now+3;return;
 }
 if(status==='dirty'&&v.phase==='collect'){
  delete v.reason;
  v.phase='linen';v.since=b.now;v.due=b.now+7;
  log(d,v,b.now,'Buồng phòng','Lấy khăn, ga và gối tại kho trước khi lên phòng '+room);return;
 }
 const phase=status==='dirty'?'clean':'inspect';
 if(v.phase!==phase||v.reason||v.actor==='Lễ tân'){
  delete v.reason;v.phase=phase;v.since=b.now;v.due=b.now+(phase==='clean'?22+draw(d,9):4);
  log(d,v,b.now,'Buồng phòng',phase==='clean'?'Đang thay ga, bổ sung khăn và vệ sinh phòng '+room:'Trưởng buồng phòng kiểm tra phòng '+room);
  return;
 }
 serviceRoom(b,room,v.id+'-'+phase);
 if(phase==='inspect'){
  log(d,v,b.now,'Buồng phòng','Phòng '+room+' đã sạch, sẵn sàng nhận khách.');
  delete d.cleaning;
 }
}

function tick(b:Book,d:ArrivalDesk,c:Conditions){
 const m=b.now%1440,list=guests(d);
 if(d.motorcade)d.motorcade=d.motorcade.filter(j=>j.at+6>=b.now);
 if(c.transit)connections(b,d);
 if(!d.guests){
  const old=[...list,...d.queue];
  d.guests=old;d.queue=[];d.bells=[];
  if(!old.length&&d.serial===0){
   for(let i=0;i<4;i++)arrive(b,d,c,'seed');
   arrive(b,d,c,m<1320?'desk':'seed');
   d.next=b.now+1;
   d.current=guests(d).find(atCounter)??guests(d)[0];
   return;
  }
 }
 const active=guests(d);
 d.bells=d.bells?.filter(bell=>bell.due>b.now);
 for(const v of active)if(v.phase==='stay'&&!v.rest)rest(d,v,true);
 for(const v of [...active])if(v.due<=b.now)dispatch(b,d,c,v);
 if(c.transit){
  const occupiedSlots=new Set(active.flatMap(v=>v.phase==='stay'&&v.excursion?[v.excursion.slot]:[]));
  for(const v of active){
   if(v.phase!=='stay'||v.excursion||!v.room||v.due-b.now<23||m<360||m>=1290)continue;
   const slot=[0,1,2,3].find(i=>!occupiedSlots.has(i));
   if(slot===undefined)break;
   const serial=Number(v.id.split('-').at(-1));
   if(!v.hub&&serial%2===0)continue;
   const wedding=!!v.hub&&v.hub!=='marina'&&serial%4===0;
   if(!wedding&&!isRfOpen(m))continue;
   // Reserve one departure slot at a time so the guests don't meet on the ladder.
   const start=Math.max(b.now+2,...active.map(g=>g.phase==='stay'&&g.excursion?g.excursion.start+5:0));
   if(start>b.now+12||start%1440>1290)continue;
   v.excursion={slot,start,wedding};
   v.due=Math.max(v.due,start+28);
   occupiedSlots.add(slot);
   log(d,v,b.now,'Điều phối',wedding?'Hướng dẫn khách đến sảnh cưới T3.':'Hướng dẫn khách lên RF · Sky Bar.');
  }
 }
 turnover(b,d,c);
 if(daytime(m)&&active.length<capacity&&d.lastSpawn!==b.now){
  const urgent=active.filter(checkedIn).length<occupiedTarget;
  if(active.length<minimum||urgent||b.now>=d.next)arrive(b,d,c,urgent?'direct':'walk');
 }
 const line=active.filter(inLine).sort((a,b)=>a.since-b.since);
 line.forEach((v,i)=>{v.position=i+1;});
 active.filter(v=>v.phase==='enter'||v.phase==='down').sort((a,b)=>a.due-b.due)
  .forEach((v,i)=>{v.position=Math.min(5,line.length+i+1);});
 active.filter(v=>v.phase==='overflow').forEach((v,i)=>{v.position=i+1;});
 d.current=active.find(atCounter)??active.find(v=>v.phase!=='stay'&&v.phase!=='stroll')??active[0];
}
export function advanceVisits(b:Book,to:number,cut:()=>void,conditions?:Conditions,observe?:(at:number,d:ArrivalDesk)=>void){
 if(!conditions)return advanceBook(b,to,cut);
 // Initialize a fresh closing-minute session before the immutable night cut.
 if(!b.arrivals?.guests&&!b.revision&&!b.seq&&b.now%1440===1439&&b.now===b.start)b.now--;
 const d:ArrivalDesk=b.arrivals??={seed:crypto.getRandomValues(new Uint32Array(1))[0],serial:0,next:b.now,queue:[],turnovers:[],journal:[]};
 // Only visit actual decision boundaries, including the opening of the next shift.
 while(true){
  const list=guests(d),morning=day(b.now)*1440+360;
  const opening=b.now%1440>=1320?morning+1440:morning;
  const spawn=!d.guests?b.now:list.length>=capacity?Infinity:Math.max(d.next,opening);
  const due=Math.min(spawn,conditions.transit?d.nextTransfer??b.now:Infinity,...list.map(v=>v.due),...(d.bells??[]).map(v=>v.due),d.cleaning?.due??d.turnovers[0]?.due??Infinity);
  if(due>to)break;
  const at=Math.max(b.now,due);
  if(at%1440===1439){
   if(at===to)break;
   advanceBook(b,at+1,cut);
  }else advanceBook(b,at,cut);
  tick(b,d,conditions);
  observe?.(b.now,d);
 }
 if(to>b.now)advanceBook(b,to,cut);
}

export function activityLabel(v:Visit){
 return v.name+' · '+(v.room?'P. '+v.room:v.slot?'Trà '+v.slot:'Sảnh')+' · '+hh(v.since);
}
