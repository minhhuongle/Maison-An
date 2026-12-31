import type {Workspace} from '../management/simulation/workspace';
import {employee,plans} from '../management/simulation/officeWork';
import {agent} from '../management/simulation/registry';
import {posts} from '../management/simulation/servicePosts';
import {ledger} from '../management/simulation/businessEngine';
import {day,hh,iso,rooms,stamp,type Book} from './ledger';
import {guests as visitors,atCounter,inLine} from './arrivals';
import type {ReportType} from './reportClock';

import {estateAt,executiveReceipts} from '../estate';
type Task={department:string;task:string;action:string};
type Backlog={urgent:Task[];carryover:Task[]};
const team=(id:string)=>agent(id)?.department[0]??id;
const carryKey='maison_an_carryover_tasks';

// Copy the shift at the crossing. The queued room transaction may finish several ticks later.
export function captureShift(board:Workspace,reportType:ReportType){
 const s=board.data,at=s.minute,today=day(at),business=s.business;
 const {urgent,carryover}:Backlog={urgent:[],carryover:[]};
 const maintenance:string[]=[],sold:string[]=[];
 for(const r of rooms){
  const status=s.pa01.nights[today]?.[r.roomId]?.state;
  if(status==='maintenance')maintenance.push(r.roomId);
  if(status==='sold')sold.push(r.roomId);
 }
 for(const t of s.shift.work?.tasks??[]){
  if(t.status==='done')continue;
  const critical=t.unit==='house'&&t.slot<2||t.unit==='safety'&&t.slot===2;
  (critical?urgent:carryover).push({
   department:plans.find(p=>p[0]===t.unit)?.[1]??t.unit,
   task:t.title+' · '+(employee(t.assignee)?.name??t.assignee)+' · hạn '+stamp(t.due)+(t.reason?' · '+t.reason:''),
   action:t.next||'Xác nhận tiến độ với trưởng bộ phận.'
  });
 }
 for(const p of s.shift.work?.posts??[])if(p.status!=='returned'&&p.start<=at){
  const post=posts.find(row=>row.id===p.actor);
  const planning=p.actor==='A50'||p.actor==='A56';
  (planning?carryover:urgent).push({
   department:p.actor==='A35'?'Bellboy':post?.area??team(p.actor),
   task:[post?.title,p.summary].filter(Boolean).join(' · ')||p.id,
   action:planning?'Đối chiếu biên nhận và bổ sung hồ sơ trong ca sáng.':'Điều phối người hỗ trợ tại chốt và báo kết quả cho trưởng ca.'
  });
 }
 for(const incident of business.incidents)if(incident.status==='open'){
  urgent.push({department:team(incident.owner),task:incident.title,action:incident.choice||'Xác minh sự cố và báo Giám đốc trực.'});
 }
 for(const t of business.tasks)if(['running','queued','failed'].includes(t.status)){
  carryover.push({department:team(t.owner),task:t.title,action:t.error||t.criterion||'Rà lại đầu ra và phân công người xử lý.'});
 }
 for(const p of business.proposals)if(['DRAFT','REVIEWED','PENDING_APPROVAL','PARTIAL_FAILED'].includes(p.status)){
  carryover.push({department:team(p.owner),task:p.title,action:'Đối chiếu dự toán và trình Giám đốc quyết định.'});
 }
 for(const d of s.decisions)if(d.status==='pending'){
  carryover.push({department:team(d.owner),task:d.change.title,action:'Chuẩn bị hồ sơ để Giám đốc xem xét.'});
 }
 for(const stay of s.shift.stays)if(stay.status==='blocked'||stay.status==='waiting'){
  urgent.push({department:'Lễ tân',task:'Khách chờ xử lý · '+stay.id,action:'Kiểm tra phòng thay thế và báo giờ nhận phòng cho khách.'});
 }
 const events=s.shift.journal.filter(e=>e.at<=at).slice(-8).map(e=>({at:e.at,text:e.actor+' → '+e.to+' · '+e.note}));
 return {estate:executiveReceipts(estateAt(s.id,at)),reportType,at,session:s.id,simDay:today-day(business.opening.at)+1,urgent,carryover,events,maintenance,sold,
  blocked:!!s.shift.work?.blockedRoute,budget:ledger(business).available};
}

type Shift=ReturnType<typeof captureShift>;
export function timelineReport(b:Book,s:Shift,previous:Task[]=[]){
 const {at,simDay,reportType}=s,today=day(at);
 if(b.now!==at)throw Error('Sổ phòng chưa đồng bộ với đồng hồ khách sạn.');
 const visits=visitors(b.arrivals);
 const base={estate:s.estate,reportType,simDay,date:iso(today),time:hh(at)};
 if(reportType==='EVENING_BACKLOG'){
  const urgent=[...s.urgent],carryover=[...s.carryover];
  const repairs=new Set(s.maintenance);
  for(const [room,state] of Object.entries(b.rooms)){
   if(state==='repair')repairs.add(room);
   else if(state==='dirty'||state==='inspect')urgent.push({department:'Buồng phòng',task:'Phòng '+room+(state==='dirty'?' chờ dọn':' chờ nghiệm thu'),
    action:state==='dirty'?'Thay ga, bổ sung khăn và nghiệm thu trước 22:00.':'Kiểm tra vệ sinh và xác nhận phòng sạch trước 22:00.'});
  }
  for(const room of repairs){
   const active=b.folios.some(f=>f.room===room&&f.state==='in');
   (active?urgent:carryover).push({department:'Kỹ thuật',task:'Bảo trì phòng '+room,
    action:active?'Liên hệ khách và điều kỹ thuật viên ngay.':'Giữ phòng ngoài quỹ bán và xếp lịch sửa đầu ngày.'});
  }
  for(const v of visits){
   if(inLine(v)||atCounter(v)||v.phase==='overflow')urgent.push({department:'Lễ tân',task:v.name+' đang chờ tại quầy',
    action:v.room?'Kiểm tra hồ sơ phòng '+v.room+' và hoàn tất thủ tục.':'Xác nhận nhu cầu và bố trí chỗ phù hợp.'});
   if(['waitLift','escort','ride','hall','deliver'].includes(v.phase)&&!v.solo)urgent.push({
    department:'Bellboy',task:'Hỗ trợ khách đến phòng '+v.room,action:'Xác nhận giao hành lý và báo lại cho lễ tân.'});
   if(v.reason&&!inLine(v)&&!atCounter(v))urgent.push({department:'Trực ca',task:v.reason,action:'Kiểm tra vướng mắc và cập nhật cho '+v.name+'.'});
  }
  for(const f of b.folios)if(f.state==='in'){
   const prefix='Phòng '+f.room+' · ';
   if(f.order)urgent.push({department:'Dịch vụ',task:prefix+f.order.label,action:'Xác nhận giờ phục vụ và bàn giao cho khách.'});
   if(f.dispute||f.payment?.unknown)urgent.push({department:'Lễ tân',task:prefix+'cần đối soát',action:'Xác minh giao dịch và phản hồi khách trước bàn giao ca.'});
   if(f.incident&&!f.incident.moved)urgent.push({department:'Kỹ thuật',task:prefix+'sự cố điều hòa',
    action:f.incident.approved?'Xác nhận khách đồng ý chuyển phòng và hỗ trợ hành lý.':'Kiểm tra điều hòa và trình phương án chuyển phòng.'});
   if(f.inspection==='asked'||f.inspection==='extra')urgent.push({department:'Buồng phòng',task:prefix+'chờ kiểm phòng khi trả',
    action:'Chốt kiểm kê minibar với khách và báo kết quả cho Lễ tân.'});
  }
  urgent.push({department:'An ninh & Kỹ thuật',task:s.blocked?'Lối đi đang bị chặn':'Kiểm tra cửa chính và thang máy',
   action:'Kiểm tra lối thoát, cửa và thang máy trước 22:00. Báo trưởng ca nếu phát hiện bất thường.'});
  return {...base,reportType,urgent,carryover};
 }
 const names=new Map(visits.map(v=>[v.id,v.name]));
 const occupied=b.folios.filter(f=>f.state==='in'&&f.room);
 const guests=occupied.map(f=>({room:f.room,name:names.get(f.owner)??'Khách '+f.code,people:f.people}));
 const booked=b.folios.filter(f=>f.state==='reserved'&&!f.ticket&&f.in===today);
 const checkins=booked.map(f=>f.room+' · '+(names.get(f.owner)??f.code));
 const checkouts=occupied.flatMap(f=>{
  const v=visits.find(v=>v.folio===f.id);
  if(v&&v.phase==='stay'&&v.due<today*1440+720)return [f.room+' · dự kiến '+hh(v.due)];
  if(f.out<=today||v&&['outHall','down','checkoutLine','checkout','verify','release'].includes(v.phase))return [f.room+' · chờ trả'];
  return [];
 });
 const departures=b.rows.filter(r=>r.kind==='departure'&&r.day===today&&r.at%1440<720).map(r=>r.room+' · '+hh(r.at));
 const blocked=new Set([...s.sold,...s.maintenance,...Object.keys(b.rooms),...guests.map(g=>g.room),...booked.map(f=>f.room)]);
 const available=rooms.filter(r=>!blocked.has(r.roomId)).length;
 const journal=[...s.events,...(b.arrivals?.journal??[]).filter(e=>e.at<=at&&e.actor!==e.name)
  .map(e=>({at:e.at,text:e.actor+' · '+e.line}))].sort((a,b)=>b.at-a.at).slice(0,8).map(e=>stamp(e.at)+' · '+e.text);
 return {...base,reportType,total:rooms.length,available,sold:s.sold.length,maintenance:s.maintenance.length,
  guests,checkouts,departures,checkins,budget:s.budget,journal,carryover:previous};
}

export function timelineSender(){
 let timer:number|undefined,toast:HTMLElement|undefined,disposed=false;
 const notices:string[]=[];
 function showNext(){
  if(disposed||!notices.length)return;
  toast=document.createElement('output');
  toast.setAttribute('role','status');
  toast.style.cssText='position:fixed;right:16px;bottom:16px;z-index:2147483646;max-width:min(365px,85vw);padding:12px 16px;background:#faf6f0;color:#0f172a;border:1px solid #b8860b;border-radius:12px;font:14px/1.5 system-ui;box-shadow:0 6px 24px #0f172a26;pointer-events:none';
  toast.textContent=notices.shift()!;
  (document.fullscreenElement??document.body).appendChild(toast);
  timer=window.setTimeout(()=>{toast?.remove();toast=undefined;showNext();},4000);
 }
 function notify(message:string){
  if(disposed)return;
  notices.push(message);
  if(!toast)showNext();
 }
 async function send(b:Book,s:Shift){
  const morning=s.reportType==='MORNING_GM_TODO';
  const key='maison_an_gm_'+(morning?'morning':'backlog')+'_day_'+s.simDay;
  let claimed=false;
  try{
   if(sessionStorage.getItem(key))return;
   let previous:Task[]=[];
   if(morning){
    const raw=localStorage.getItem(carryKey);
    if(raw){
     let saved;
     try{saved=JSON.parse(raw);}catch{/* Ignore damaged or obsolete handovers. */}
     if(saved?.session===s.session&&saved.simDay===s.simDay-1&&Array.isArray(saved.tasks))previous=saved.tasks;
    }
   }
   const data=timelineReport(b,s,previous);
   if(!morning)localStorage.setItem(carryKey,JSON.stringify({session:s.session,simDay:s.simDay,tasks:data.carryover}));
   sessionStorage.setItem(key,'pending');claimed=true;
   const response=await fetch('/api/send-timeline-report',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
   const result=await response.json();
   if(!response.ok||result?.ok!==true)throw Error('Không thể gửi báo cáo.');
   sessionStorage.setItem(key,result.preview?'preview':'sent');
   if(result.preview){
    console.info('[Maison An] Bản xem thử báo cáo',data);
    notify('Đã tạo bản xem thử báo cáo '+data.time+' Ngày '+data.simDay+' trong console. Chưa gửi email vì thiếu khóa Resend.');
   }else notify(morning?'Agent AI đã tự động gửi To-Do Checklist Giám đốc Ngày '+s.simDay+' (08:30 AM) tới email':
    'Agent AI đã tự động gửi Báo cáo Tồn đọng (Dứt điểm ca đêm & Chuyển ngày sau) Ngày '+s.simDay+' tới email');
  }catch{
   if(claimed)sessionStorage.removeItem(key);
   notify('Chưa xác nhận gửi báo cáo. Vui lòng kiểm tra kết nối và cấu hình Resend.');
  }
 }
 return {send,dispose(){disposed=true;window.clearTimeout(timer);toast?.remove();}};
}
