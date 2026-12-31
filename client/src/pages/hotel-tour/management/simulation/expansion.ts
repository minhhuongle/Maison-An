import type {Workspace} from './workspace';
import type {Book} from '../../commerce/ledger';
import {ledger, reserveExpansion} from './businessEngine';
import {observe, today} from './businessHistory';

import {approach,layout,promenade,site,type Parcel,type Status} from './cadastre';
type Session=Workspace['data'];
// Reallocate shifts around acquired lots, with a midday break even on a single-site day.
function surveyShifts(office:Expansion){
 const free=office.plots.filter(p=>!office.contracts.has(p.id));
 if(!free.length)return [];
 const am=free.length>=4?2:1;
 const morning=free.slice(0,am),afternoon=free.length===1?free:free.slice(am);
 const shift=(list:typeof free,start:number,span:number)=>list.map((plot,i)=>({
  plot,path:route(plot),start:start+i*span/list.length,end:start+(i+1)*span/list.length
 }));
 return [...shift(morning,510,180),...shift(afternoon,810,120)];
}
export const milestones=[510,540,600,630,690,720,810,870,930,1005,1020,1110,1439];
export function nextMilestone(at:number){
 return today(at)*1440+(milestones.find(t=>t>at%1440)??1440);
}

function survey(p:Parcel,at:number){
 const {id,x,z,w,d,road,alert,zone,legal,ask,unit}=p;
 return {id,at,zone,legal,ask,unit,area:w*d,perimeter:2*(w+d),boundary:[x-w/2,z-d/2,x+w/2,z+d/2],road,alert};
}
type Survey=ReturnType<typeof survey>;
export function assess(s:Survey){
 const p=s;
 const safety=Math.max(0,100-(s.alert?35:0)-(s.road<6?12:0)-(p.zone!=='Dịch vụ'?20:0)-(p.legal!=='Hợp lệ'?18:0));
 const value=Math.round(s.area*p.unit*(.7+.003*safety));
 const roi=Math.round((value-p.ask)*1000/p.ask)/10;
 const recommendation=p.legal==='Tranh chấp'||roi<0?'Từ chối':safety>=80&&roi>=10?'Mua':'Chờ';
 return {...s,legal:p.legal,zone:p.zone,safety,ask:p.ask,value,roi,recommendation};
}
type Report=ReturnType<typeof assess>;
export function decide(r:Report,available:number){
 const reasons=[];
 if(available<r.ask)reasons.push('Thiếu ngân sách');
 if(r.safety<80||r.recommendation!=='Mua'||r.zone!=='Dịch vụ'||r.legal!=='Hợp lệ')reasons.push('Chưa đạt thẩm định');
 return {id:r.id,reason:reasons.join(' · '),cost:reasons.length?0:r.ask};
}

function guestIssues(b?:Book){
 const entries=new Map<string,string>();
 for(const [room,status] of Object.entries(b?.rooms??{}))
  entries.set('room'+room,room+' · '+({dirty:'Chờ dọn',inspect:'Chờ kiểm tra',repair:'Chờ sửa'}[status]));
 for(const f of b?.folios??[]){
  if(f.dispute||f.incident&&!f.incident.moved)entries.set(f.id,'Phòng '+f.room+' · '+(f.dispute||'Sự cố riêng tư'));
  if(f.order&&!f.order.paid&&!f.order.post)entries.set('order'+f.id,'Yêu cầu · '+f.order.label);
 }
 return Array.from(entries,([id,title])=>({id,title}));
}
function backlog(s:Session){
 const entries=new Map<string,string>();
 for(const row of s.shift.stays)if(['waiting','blocked'].includes(row.status))entries.set(row.id,'Chờ hỗ trợ · '+(row.room||row.id));
 for(const i of s.business.incidents)if(i.status==='open')entries.set(i.id,i.title);
 for(const t of s.shift.work?.tasks??[])if(t.status!=='done')entries.set(t.id,t.unit+' · '+t.title);
 for(const t of s.business.tasks)if(['failed','queued','running'].includes(t.status))entries.set(t.id,t.title);
 for(const e of s.shift.journal){
  if(e.action==='done')entries.delete('case'+e.caseId);
  else if(e.action==='request'||e.action==='escalate')entries.set('case'+e.caseId,e.area+' · '+e.note);
 }
 if(!s.business.service.lifeguard)entries.set('rf','RF · Bổ sung cứu hộ hồ bơi');
 return Array.from(entries,([id,title])=>({id,title}));
}
function revenue(at:number,b?:Book){
 const totals={room:0,dining:0,rf:0};
 for(const row of b?.rows??[]){
  if(today(row.at)!==today(at)||row.at>at||!['night','sale','discount'].includes(row.kind))continue;
  if(row.dept==='room'||row.kind==='night')totals.room+=row.amount;
  else if(['pool','bar','tea'].includes(row.dept))totals.rf+=row.amount;
  else if(['mini','meal','dinner'].includes(row.item??'')||row.dept==='mini')totals.dining+=row.amount;
 }
 return totals;
}
function finance(s:Session,b?:Book){
 const business=s.business;
 const estimate=observe(business.ops,business.seed,today(s.minute),business.effects);
 const available=ledger(business).available;
 return {...revenue(s.minute,b),costs:estimate.costs+estimate.wages+estimate.campaign,available,
  margin:Math.round(1000*estimate.profit/Math.max(1,estimate.room+estimate.fb+estimate.tea))/10,
  priority:estimate.sold>=.7*estimate.available?'Cao':'Thông thường',
  threshold:Math.max(0,Math.floor(available*.9))};
}
type Issues=ReturnType<typeof backlog>;
type Day={
 day:number; agenda?:Issues; carried?:Issues; minutes?:string; finance?:ReturnType<typeof finance>;
 surveys:Survey[]; reports:Report[]; decisions:ReturnType<typeof decide>[]; closing?:Issues;
 reviewing?:boolean; plan?:string[]; log:{at:number;label:string}[];
};
type Contract={number:string;day:number;cost:number;report:Report};
function newDay(day:number):Day{return {day,surveys:[],reports:[],decisions:[],log:[]}}

export class Expansion {
 current=newDay(0);
 previous?:Day;
 contracts=new Map<string,Contract>();
 plots=layout();
 shifts=surveyShifts(this);
 private revision=0;
 private listeners=new Set<()=>void>();
 subscribe=(notify:()=>void)=>{this.listeners.add(notify);return ()=>{this.listeners.delete(notify)}};
 readRevision=()=>this.revision;
 private publish(){
  this.revision++;
  for(const notify of this.listeners)notify();
 }
 status(id:Parcel['id']):Status{
  if(this.contracts.has(id))return 'owned';
  const day=this.current;
  if(!day.surveys.some(s=>s.id===id))return 'vacant';
  if(day.reviewing)return 'review';
  const r=day.reports.find(s=>s.id===id);
  // An otherwise eligible lot outside today's budget stays on the market.
  return r&&r.recommendation!=='Mua'?'hold':'sale';
 }
 private origin?:number;
 private cursor=-1;
 private session?:Session;
 private skipPast=false;
 // The IndexedDB commit follows Workspace.tick. Reconcile only the matching
 // clock cut, retaining the staff snapshot from that instant on fast seeks.
 private pending=new Map<number,(book:Book)=>void>();
 settle(book:Book){
  this.pending.get(book.now)?.(book);
  this.pending.delete(book.now);
 }
 reset(){
  if(this.session)reserveExpansion(this.session.business,0);
  this.pending.clear();this.session=undefined;this.contracts.clear();this.current=newDay(0);this.previous=undefined;
  this.cursor=-1;this.origin=undefined;this.skipPast=true;
  this.plots=layout();this.shifts=surveyShifts(this);this.publish();
 }
 get active(){return this.session!==undefined}
 get invested(){return Array.from(this.contracts.values()).reduce((sum,c)=>sum+c.cost,0)}
 get available(){return this.session?ledger(this.session.business).available:0}
 sync(s:Session,b?:Book){
  if(this.session&&this.session.id!==s.id)this.reset();
  this.session=s;
  const date=today(s.minute);
  const first=this.origin===undefined;
  if(this.origin===undefined){
   this.origin=date;
   // A late join can inspect today's reports but cannot retroactively spend funds.
   this.cursor=this.skipPast?s.minute-1:date*1440-1;
   this.skipPast=false;
  }
  reserveExpansion(s.business,this.invested);
  if(s.minute<=this.cursor)return;
  const day=date-this.origin;
  const refresh=first||day!==this.current.day;
  if(day!==this.current.day){
   this.previous=this.current;
   this.current=newDay(day);
  }
  if(refresh){
   this.plots=layout(s.business.seed,day,this.plots.filter(p=>this.contracts.has(p.id)));
   this.shifts=surveyShifts(this);
  }
  const d=this.current;
  const logSize=d.log.length;
  for(const cut of this.pending.keys())if(cut<s.minute-1440)this.pending.delete(cut);
  for(const at of milestones){
   const absolute=date*1440+at;
   if(absolute<=this.cursor||absolute>s.minute)continue;
   const note=(label:string)=>d.log.push({at,label});
   if(at===510||at===810)note('Đội khảo sát xuất phát');
   const slots=this.shifts;
   const surveyed=slots.findIndex(slot=>slot.end===at);
   if(surveyed>=0){
    const p=slots[surveyed].plot;
    if(!slots.slice(surveyed+1).some(slot=>slot.plot===p)){
     d.surveys.push(survey(p,at));note('Chuyển phiếu đo lô '+p.id+' đến cơ sở');
    }
   }
   if(at===540){
    const jobs=backlog(s),prior=this.previous;
    const agenda=(book?:Book)=>{
     const items=[...jobs,...guestIssues(book)],old=prior?.closing??[];
     d.carried=old.filter(o=>items.some(row=>row.id===o.id));
     d.agenda=items.filter(row=>!d.carried!.some(o=>o.id===row.id));
    };
    agenda(b);this.pending.set(absolute,agenda);
    note('Họp giao ban · Phòng họp tầng 2');
   }
   if(at===630){
    const jobs=backlog(s);
    d.finance=finance(s,b);
    const finish=(book?:Book)=>{
     const pending=[...jobs,...guestIssues(book)];
     const list=[...d.carried??[],...d.agenda??[]];
     const open=list.filter(o=>pending.some(p=>p.id===o.id));
     d.minutes=list.length+' việc · '+(list.length-open.length)+' đã xử lý · '+open.length+' chuyển theo dõi';
     Object.assign(d.finance!,revenue(absolute,book));
    };
    finish(b);this.pending.set(absolute,finish);
    note('Chốt biên bản giao ban');
    note('Đọc tài chính và phân tích mở rộng');
   }
   if(at===720)note('Chốt phân tích ngân sách');
   if(at===930){d.reviewing=true;note('Thẩm định quy hoạch và pháp lý');}
   if(at===1005){
    d.reviewing=false;d.reports=d.surveys.map(assess);note('Bàn Giám đốc nhận '+d.reports.length+' hồ sơ đầu tư');
   }
   if(at===1020){
    d.plan=this.plots.filter(p=>!this.contracts.has(p.id)).map(p=>p.id+' · '+p.zone+' · '+p.legal);
    note('Đối chiếu quy hoạch đô thị');
   }
   if(at===1110&&s.minute===absolute&&d.plan){
    for(const report of [...d.reports].sort((a,b)=>b.roi-a.roi)){
     if(this.contracts.has(report.id))continue;
     const decision=decide(report,this.available);
     d.decisions.push(decision);
     if(decision.cost){
      this.contracts.set(report.id,{number:'AGS-'+d.day+'-'+report.id,day:d.day,cost:decision.cost,report});
      reserveExpansion(s.business,this.invested);
     }
     note('Lô '+report.id+' · '+(decision.reason||'Đã đầu tư / Mở rộng quy mô'));
    }
   }
   if(at===1439){
    const jobs=backlog(s);
    const close=(book?:Book)=>{d.closing=[...jobs,...guestIssues(book)]};
    close(b);this.pending.set(absolute,close);note('Bàn giao cuối ngày');
   }
  }
  this.cursor=s.minute;
  if(refresh||d.log.length!==logSize)this.publish();
 }
}
export const surveyBase={x:site.x+3,z:promenade};
function route(p:Parcel){
 const {x,z}=p,edge=p.w/2-1.45,depth=p.d/2-1.45;
 const entry=[surveyBase,...approach(p),{x,z:z+depth}];
 const corners=[{x:x-edge,z:z+depth},{x:x-edge,z:z-depth},{x:x+edge,z:z-depth},{x:x+edge,z:z+depth}];
 const path=[...entry,...corners,...entry.slice().reverse()];
 // Weight travel by distance rather than waypoint count. Reserve one third
 // of each shift for stationary readings, split equally between corners.
 const spans=path.slice(1).map((to,i)=>{
  const from=path[i],dx=to.x-from.x,dz=to.z-from.z;
  return {from,dx,dz,length:Math.hypot(dx,dz),measure:i+1>=entry.length&&i+1<entry.length+4};
 });
 const distance=spans.reduce((sum,s)=>sum+s.length,0);
 let cursor=0;
 return spans.map(s=>{
  const start=cursor,travel=s.length/distance*2/3;
  cursor+=travel+(s.measure?1/12:0);
  return {...s,start,travel,until:cursor};
 });
}
export function patrol(minute:number,expansion:Expansion){
 const slot=expansion.shifts.find(s=>minute>=s.start&&minute<s.end);
 if(!slot)return {...surveyBase,walking:false,angle:0,measuring:false};
 const {start,end,path}=slot,t=(minute-start)/(end-start);
 const leg=path.find(s=>t<s.until)??path[path.length-1];
 const {from,dx,dz}=leg,u=Math.min(1,(t-leg.start)/leg.travel);
 return {x:from.x+dx*u,z:from.z+dz*u,walking:u<1,angle:Math.atan2(dx,dz),measuring:leg.measure&&u===1};
}
