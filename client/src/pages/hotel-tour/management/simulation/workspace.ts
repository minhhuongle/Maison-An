import {departmentHeads} from '../../briefing';
import {attachEvidence} from './handover';
import {nextReport} from '../../commerce/reportClock';
import {staffLine} from './staffLine';
import {employee,newWork,runOffices,officeHours} from './officeWork';
import {checkPosts} from './servicePosts';
import {approveAlternative,newShift,runShift,repairAnswer,trend,type Shift} from './autonomy';
import {aggregate,capacity,today,description,number,period,previousPeriod,vnd,when} from './businessHistory';
import {ledger} from './businessEngine';
import {fmt} from './operations';
import {agent,registry} from './registry';
import {isAdvice} from './perspective';
import type {AgentId} from './scenarios';
import {applyChange,createOperations,metrics,normalize,reason,type Change,type Operations,type Plan} from './reasoning';
import {advance,checkpoint,createBusiness,analyze,businessSummary,syncOperations,type Business} from './business';
import {identity} from '../../../../config/identity';
import {person,duty} from './staffDirectory';
export const groupName=identity.staffThread;

export interface Profile {name:string;honorific:string}
export function profile(name:string,honorific:string):Profile{
  const safe=(v:string,len:number)=>{
    const trimmed=v.normalize('NFC').trim().replace(/\s+/g,' ');
    if(!trimmed||trimmed.length>len||!/^[\p{L}\p{M}\p{N} .’'-]+$/u.test(trimmed))throw Error('Hãy nhập tên và xưng hô hợp lệ.');
    return trimmed;
  };
  return {name:safe(name,40),honorific:safe(honorific,18)};
}
export const address=(p:Profile)=> ['Anh','Chị','Bạn'].includes(p.honorific)?p.honorific.toLowerCase()+' '+p.name:p.honorific+' '+p.name;
export const greeting=(p:Profile)=>'Thưa '+address(p)+', ';
export const time=(minute:number)=>[Math.floor(minute/60)%24,minute%60].map(n=>('0'+n).slice(-2)).join(':');
export const key='maisonan.simulation.free.v3';
export const nameOf=(id:AgentId)=>agent(id)?.name[0]??id;
type Source='GM'|'Qwen3'|'Quy tắc'|'Thư ký'|'Dự phòng';
interface Entry {id:string;request:string;from:AgentId;body:string;source:Source;reference:string;minute:number;read:boolean;thread:string;phone?:boolean;meeting?:string;call?:string;version:number;report?:{days:number;values:ReturnType<typeof metrics>};board?:{title:string;period:string;source:string;unit:string;rows:{label:string;value:number}[]}}
interface Meeting {id:string;participants:AgentId[];seats:AgentId[];state:'requested'|'preparing'|'active'|'ended'|'cancelled';start:number;end?:number;remote:AgentId[];agenda?:string;urgent?:boolean;invitedBy?:AgentId;baseline?:Operations;report?:{summary:string;full:string}}
export interface Call {
  id:string; caller:AgentId; group:boolean; participants:AgentId[];
  state:'connecting'|'ringing'|'active'|'ended';
  members:Partial<Record<AgentId,'ringing'|'active'|'busy'|'absent'|'ended'>>;
  connectedAt?:number; endedAt?:number; receiver?:AgentId;
  reason?:'busy'|'declined'|'failed'|'missed'|'ended'|'offline';
}
interface Decision {id:string;change:Change;request:string;owner:AgentId;status:'pending'|'approved'|'rejected'|'superseded'|'undone';meeting?:string;note?:string;before?:Operations;at?:number}
type Route=Pick<Plan,'intent'|'targets'|'confidence'|'reason'|'tools'|'days'> & {id:string;thread:string;command:string;version:number}
// The secretary hands the meeting record to executive reporting. Both steps
// are deterministic. The report never initiates a new approval or a model call.
function recordTurns(s:Session,id:string){
  const turns=s.messages.filter(e=>e.meeting===id&&!e.phone&&e.thread==='all');
  return {author:'A05' as const, recipient:agent('A05')!.recipient, lines:turns.map(e=>[
    when(e.minute),e.from==='A02'?s.profile?.name:person(e.from)?.name,nameOf(e.from),e.body,
    'Căn cứ · '+e.reference+' · '+e.source
  ].filter(Boolean).join(' — '))};
}

function reconcileReport(record:ReturnType<typeof recordTurns>,b:Business,id:string){
  if(record.recipient!=='A72')throw Error('Thiếu người nhận báo cáo điều hành.');
  const current=period(b.now,'7 ngày qua'),previous=previousPeriod(current);
  const summary=[nameOf(record.author)+' · '+record.lines.length+' lượt phát biểu',
    nameOf(record.recipient)+' điều hành · Sổ ngày đã chốt tại '+when(b.now)];
  for(const span of [previous,current]){
    const x=aggregate(b.history,span,b.now);
    summary.push(description(span)+' · '+x.coverage+' ngày');
    if(x.days!==span.end-span.start){summary.push('Chưa đủ ngày đã chốt để so sánh.');continue;}
    summary.push('Doanh thu '+vnd(x.revenue)+' · Lợi nhuận '+vnd(x.profit)+' · Công suất '+
      (x.occupancy===null?'chưa có dữ liệu':number(x.occupancy)+'%'));
  }
  const {held,spent,available}=ledger(b);
  summary.push('Ngân sách toàn khách sạn · Giữ '+vnd(held)+' · Đã chi '+vnd(spent)+' · Còn '+vnd(available));
  for(const p of b.proposals.filter(p=>p.meeting===id&&p.signedBy&&p.status!=='REJECTED')){
    const jobs=b.tasks.filter(t=>t.proposal===p.id);
    const actual=jobs.reduce((sum,t)=>sum+t.spent,0);
    summary.push(p.title+' · Đã chi '+vnd(actual)+' / '+vnd(p.budget)+' · Chênh so với trần '+vnd(actual-p.budget));
    for(const job of jobs.filter(j=>j.status==='failed'||(j.status==='running'||j.status==='queued')&&j.due<b.now)){
      summary.push((job.status==='failed'?'Cần xử lý lỗi':'Quá hạn')+' · '+nameOf(job.owner)+' · '+job.title+' · '+when(job.due));
    }
  }
  return summary;
}
interface Invitation {
  agenda:string;targets:AgentId[];place:string;when?:string;missing:'recipients'|'confirmation'|'date'|'cancelled'|'sent';confirmed?:number;
}
interface Session {
  visitor?:boolean;
  followUps?:{id:string;due:number;sent?:boolean}[];
  shift:Shift; invitations:Record<string,Invitation>;
  schema:5;revision:number;business:Business;pa01:Inventory;
  id:string;sequence:number;minute:number;profile?:Profile;ops:Operations;messages:Entry[];routes:Route[];
  meetings:Meeting[];calls:Call[];decisions:Decision[];opened?:string;maxVoices:number;challengeTurns?:number;
}
import {inventory,type Inventory} from '../../roomLedger';
function fresh():Session{
  const id='free-'+(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2));
  const ops=createOperations(),business=createBusiness(id,ops);
  business.now-=business.now%1440;business.opening.at=business.now;
  return {id,pa01:inventory(business.now),shift:newShift(),invitations:{},schema:5,revision:0,business,sequence:0,minute:business.now,ops,messages:[],routes:[],meetings:[],calls:[],decisions:[],maxVoices:2};
}
// Daily rows are append-only. Publish the immutable prefix first, then atomically
// replace the session with its reference and tail. Old, self-contained saves still load.
const archiveKey=(id:string)=>key+'.days.v1.'+id;
type StoredSession=Session & {archivedDays?:number};
function restore(storage?:Storage):Session {
  try {
    const data=storage?.getItem(key);
    if(!data)return fresh();
    const s:StoredSession=JSON.parse(data);
    if(s.schema===5&&s.archivedDays!==undefined){
      const prefix=JSON.parse(storage?.getItem(archiveKey(s.id))??'null');
      if(!Array.isArray(prefix)||prefix.length!==s.archivedDays||!Array.isArray(s.business.history))return fresh();
      s.business.history=prefix.concat(s.business.history);
      delete s.archivedDays;
    }
    if(!s.id.startsWith('free-')||!Number.isSafeInteger(s.sequence)||(!s.profile&&!s.visitor)||!Number.isFinite(s.minute)||
      ![s.messages,s.routes,s.meetings,s.calls,s.decisions].every(Array.isArray)||
      ![1,2,3].includes(s.maxVoices)||!Object.keys(createOperations()).every(k=>Number.isFinite(s.ops[k as keyof Operations]))||
      !s.messages.every(e=>agent(e.from)&&typeof e.body==='string'&&e.request.startsWith(s.id))||
      !s.meetings.every(m=>m.seats.length<=12&&new Set(m.seats).size===m.seats.length&&m.seats.every(i=>agent(i)?.npc)))return fresh();
    if(s.profile)s.profile=profile(s.profile.name,s.profile.honorific);
    if(!s.schema){
      s.business=createBusiness(s.id,s.ops);
      const delta=s.business.now-s.minute;
      s.minute+=delta;
      for(const m of s.meetings){m.start+=delta;if(m.end!==undefined)m.end+=delta;}
      s.schema=5;s.revision=0;
    }
    if(s.schema!==5||s.business.sessionId!==s.id||!Number.isSafeInteger(s.revision)||!Array.isArray(s.business.proposals))return fresh();
    if(!s.pa01){
      try{storage?.setItem(key+'.before-pa01.'+s.id,data);}catch{return fresh();}
      s.pa01=inventory(s.minute);
    }
    if(s.pa01.version!==1||!s.pa01.nights||!Array.isArray(s.pa01.entries))return fresh();
    s.shift??=newShift();s.invitations??={};
    for(const call of s.calls){
      if(call.state!=='ended')call.reason='failed';
      call.state='ended';call.members??={};call.caller??='A02';call.group??=call.participants.length!==1;
    }
    return s;
  }catch{return fresh();}
}
const unique=(ids:AgentId[])=>[...new Set(ids.filter(i=>agent(i)&&i!=='A02'))];
const tokenLike=/(?:gh[pousr]_|github_pat_|sk-|Bearer\s+)[\w.-]{8,}|(?:api[_ -]?key|secret|password|token)\s*[:=]/i;
const validate=(text:string)=>{
  if(!text.trim()||text.length>500||tokenLike.test(text))throw Error('Chỉ nhập yêu cầu, tối đa 500 ký tự. Không dùng thông tin bí mật.');
  return text.trim();
};
export class Workspace {
  data:Session;
  saved=true;
  private revision=0;
  private listeners=new Set<()=>void>();
  operations?:{next:(at:number)=>number;sync:(s:Session)=>void;settle?:(book:import('../../commerce/ledger').Book)=>void};
  inside=false;
  // Only the 3D runtime knows whether another party has actually taken the lift.
  liftInUse?:()=>boolean;
  officeInput?:()=>import('./handover').OfficeInput;
  followOfficeJob?:(id:string)=>void;
  ready:ReadonlySet<string>=new Set();
  blocked=false;
  private archived=0;
  readonly costs={advance:0,shift:0,encode:0,write:0,notify:0,chars:0};
  private stored:string|null=null;
  constructor(private storage?:Storage){
    this.data=restore(storage);
    this.saved=!!storage;
    try{this.stored=storage?.getItem(key)??null;if(this.stored){
      if(!this.data.profile&&!this.data.visitor)this.blocked=true;
      else this.archived=JSON.parse(this.stored).archivedDays??0;
    }}catch{this.saved=false;}
  }
  get canDiscuss(){
    const m=this.live;
    return !!(this.inside&&!this.scheduled&&m&&m.state!=='requested'&&(m.seats.some(i=>this.ready.has(i))||m.remote.length));
  }
  get scheduled(){return this.live&&this.live.start>this.data.business.now;}
  openVisitor(){
    if(this.data.profile||this.data.visitor||this.blocked)return;
    this.data.visitor=true;
    const b=this.data.business;
    this.data.minute=b.opening.at=b.now+=840;
    this.data.shift.work=newWork(b.now);
    this.saveBusiness();
  }
  tick(minutes:number){
    if(this.data.business.paused||this.blocked||minutes<=0)return;
    const start=performance.now();
    const target=this.data.minute+minutes;
    if(!Number.isSafeInteger(minutes)||minutes>366*1440)throw Error('Khoảng thời gian không hợp lệ.');
    // Retain both existing handover cuts and publish exact GM snapshots on a seek.
    while(this.data.minute<target&&!this.blocked){
      const n=this.data.minute%1440;
      const nextCut=n<1020?1020:n<1439?1439:2460;
      const mark=this.data.profile?nextReport(this.data.minute):Infinity;
      const step=Math.min(target-this.data.minute,nextCut-n,mark-this.data.minute,(this.operations?.next(this.data.minute)??Infinity)-this.data.minute);
      advance(this.data.business,step);
      this.saveBusiness();
    }
    this.costs.advance=performance.now()-start;
  }
  changeRoom(caseId:string,version:number){
    if(!this.data.profile||this.blocked||!approveAlternative(this.data.shift,this.data.business,caseId,version))return false;
    this.saveBusiness();
    return !this.blocked;
  }
  followUp(id:string,at:number){
    const s=this.data,task=s.shift.work?.tasks.find(t=>t.id===id);
    const due=(Math.floor(at/1440)+1)*1440+570;
    if(!s.profile||this.blocked||!task||task.status==='done'||s.minute>=due)throw Error('Việc đã xong hoặc đã qua mốc báo lại.');
    const rows=s.followUps??=[];
    if(!rows.some(x=>x.id===id&&x.due===due)){
      rows.push({id,due});
      this.message(this.id(),'A02','Giữ mã '+id+' và hạn gốc. Báo lại lúc 09:30 sáng mai.','GM',groupName);
      this.persist();
    }
    if(!this.saved||this.blocked)throw Error('Chưa lưu được lời nhắc.');
    return due;
  }
  saveBusiness(){
    const start=performance.now();
    const meeting=this.live;
    const s=this.data;
    const work=s.shift.work??=newWork(s.minute);
    if(this.liftInUse?.())work.busyUntil=Math.max(work.busyUntil,s.business.now+1);
    const opening=work.cursor;
    runOffices(work,s.business,s.pa01,s.business.now,meeting&&!this.scheduled?meeting.seats:[],(body,at)=>{
      const entry=this.message(this.id(),'A05',body,'Quy tắc',groupName,'all');
      entry.minute=at;entry.phone=true;entry.meeting=undefined;
    },this.officeInput?.());
    runShift(s.shift,s.business,s.minute,meeting&&!this.scheduled?meeting.seats:[],e=>{
      const row=this.message(this.id(),e.actor,e.note,'Quy tắc',groupName,'all');
      row.phone=true;row.minute=e.at;row.meeting=undefined;
      if(e.action==='review'&&!meeting&&!['confirmation','recipients'].includes(s.invitations.all?.missing)){
        s.invitations.all={targets:['A13','A19','A16','A07','A43'],place:'Tầng 2',when:'09:30',agenda:'Doanh thu và công suất cuối tuần',missing:'confirmation'};
      }
    });
    for(const reminder of s.followUps??[]){
      if(reminder.sent||reminder.due>s.business.now)continue;
      const task=work.tasks.find(t=>t.id===reminder.id);
      reminder.sent=true;
      if(!task||task.status==='done')continue;
      const msg=this.message(this.id(),'A05',task.id+' · '+task.title+' · '+task.assignee+' · '+(task.reason||task.next),'Thư ký',groupName);
      msg.minute=reminder.due;msg.phone=true;
    }
    const unavailable=new Set<AgentId>(meeting&&!this.scheduled?meeting.seats:[]);
    if(s.shift.absent)unavailable.add(s.shift.absent);
    for(let at=opening+1;at<=work.cursor;at++)checkPosts(work,at,s.business,s.pa01,unavailable);
    attachEvidence(work,s.shift,opening);
    if(meeting&&meeting.state==='requested'&&this.data.minute<meeting.start&&meeting.start<=this.data.business.now){
      meeting.state='preparing';
      const notice=this.message(this.id(),'A05','Đã đến giờ họp '+time(meeting.start)+'. Mời Giám đốc đến phòng họp tầng 2.','Thư ký',groupName);
      notice.minute=meeting.start;
    }
    this.data.minute=this.data.business.now;
    this.finishDelegatedReview();
    this.operations?.sync(s);
    this.costs.shift=performance.now()-start;
    this.persist();
  }
  private finishDelegatedReview(){
    const m=this.live,b=this.data.business;
    if(!m||m.invitedBy!=='A05'||m.start+15>b.now||m.end!==undefined)return;
    const signal=trend(b,today(m.start)),slots=capacity(b.service);
    const rate=Math.round(b.ops.rate*1_000_000);
    const request=this.id();
    const lines:[AgentId,string][]=[
      ['A13',signal?.note??'Chưa đủ hai kỳ để kết luận.'],
      ['A19','Giữ giá và tặng trải nghiệm có giới hạn, theo dõi lượt đặt trực tiếp.'],
      ['A43','Tối đa '+slots.teaOnly+' gói trà hoặc '+slots.pool+' gói có hồ bơi theo nhân lực và cứu hộ.'],
      ['A07','Nếu giảm 10%, phòng mất '+vnd(Math.round(rate*.1))+' mỗi đêm. Cần biết giá vốn ưu đãi trước khi so lãi.'],
      ['A16','Chỉ nhận số gói trong hạn mức. Chưa mở bán.'],
    ];
    for(const [id,note] of lines)if(m.participants.includes(id)){
      const line=this.message(request,id,note,'Quy tắc','Rà soát nội bộ · dữ liệu ca','all',m.id);
      line.minute=m.start+15;line.read=true;
    }
    m.state='ended';m.end=m.start+15;m.report=this.minutes(m.id);
    const alert=this.message(request,'A05','Đã có biên bản rà soát nội bộ trên máy tính. Chưa thay đổi giá hoặc ngân sách.','Thư ký',groupName);
    alert.phone=true;
  }
  private notify(){this.revision++;this.listeners.forEach(notify=>notify());}
  private current(){
    if(!this.storage)return true;
    if(this.blocked||this.storage.getItem(key)!==this.stored){
      this.blocked=true;this.saved=false;this.data=restore(this.storage);this.notify();return false;
    }
    return true;
  }
  subscribe=(fn:()=>void)=>{this.listeners.add(fn);return ()=>{this.listeners.delete(fn);};};
  snapshot=()=>this.revision;
  persist(){
    try{
      if(!this.current())return;
      checkpoint(this.data.business);
      this.data.revision++;
      if(this.storage){
        const start=performance.now(),s=this.data,rows=s.business.history;
        const archive=archiveKey(s.id);
        if(!this.archived&&rows.length&&typeof this.storage.key==='function'){
          const existing=this.storage.getItem(archive);
          const n=existing?JSON.parse(existing).length:rows.length;
          const prefix=JSON.stringify(rows.slice(0,n));
          if(!existing)this.storage.setItem(archive,prefix);
          if(!existing||existing===prefix)this.archived=n;
        }
        if(this.archived&&this.storage.getItem(archive)===null){
          this.storage.setItem(archive,JSON.stringify(rows.slice(0,this.archived)));
        }
        const next=JSON.stringify(this.archived?{...s,archivedDays:this.archived,
          business:{...s.business,history:rows.slice(this.archived)}}:s);
        const ready=performance.now();
        this.costs.encode=ready-start;
        if(!this.current())return;
        this.storage.setItem(key,next);
        this.costs.write=performance.now()-ready;
        this.costs.chars=next.length;
        this.stored=next;this.saved=true;
      }
    }catch{this.saved=false;}
    const notify=performance.now();this.notify();this.costs.notify=performance.now()-notify;
  }
  private id(){return this.data.id+'.'+(++this.data.sequence);}
  get meeting(){return this.data.meetings.at(-1);}
  get live(){const m=this.meeting;return m&&m.end===undefined?m:undefined;}
  get call(){const c=this.data.calls.at(-1);return c&&c.state!=='ended'?c:undefined;}
  get pending(){return this.data.decisions.find(d=>d.status==='pending');}
  readThread(ids:string[]){
    const seen=new Set(ids);
    for(const m of this.data.messages)if(seen.has(m.id))m.read=true;
    this.persist();
  }
  get unread(){return this.data.messages.filter(e=>!e.read).length;}
  status(id:AgentId,ready:ReadonlySet<string>){
    if(id==='A02')return 'Bạn · GM';
    if(this.call?.participants.includes(id))return this.call.state==='connecting'?'Đang gọi':'Đang trao đổi';
    const m=this.live;
    if(m?.participants.includes(id))return this.scheduled?'Đã hẹn '+time(m.start):m.remote.includes(id)?'Từ xa':ready.has(id)?'Đã ngồi':m.state==='requested'?'Đã mời':'Đang tới';
    const current=duty(id,this.data.minute);
    return current&&!current.working?current.task:'Sẵn sàng';
  }
  private message(request:string,from:AgentId,body:string,source:Source,reference:string,thread='all',meeting=this.live?.id){
    const s=this.data;
    const entry:Entry={id:this.id(),request,from,body,source,reference,minute:s.minute,read:from==='A02',thread,
      meeting,call:this.call?.id,version:s.ops.version};
    s.messages.push(entry);return entry;
  }
  setProfile(name:string,honorific:string,start?:number){
    const p=profile(name,honorific);
    const first=!this.data.profile;this.data.profile=p;
    if(first&&!this.data.visitor&&start!==undefined&&Number.isInteger(start)&&start>=0&&start<1440){
      const b=this.data.business;
      b.now=b.now-b.now%1440+start;b.opening.at=b.now;
      this.data.minute=b.now;
    }
    if(first&&!this.data.shift.work)this.data.shift.work=newWork(this.data.minute);
    if(first)this.message(this.id(),'A67','Lumi sẵn sàng tra cứu số liệu và mời các bộ phận lên tầng 2.','Quy tắc','Khởi tạo phiên');
    if(first){this.saveBusiness();return;}
    this.persist();
  }
  reset(){
    try{
      if(!this.current())return;
      // Keep both the previous archive prefix and its tail when starting another simulation.
      if(this.stored)this.storage?.setItem(key+'.saved.'+this.data.id,this.stored);
      this.storage?.removeItem(key);this.stored=null;this.archived=0;}
    catch{this.saved=false;this.notify();return;}
    this.data=fresh();this.notify();
  }
  open(id:string){
    const row=this.data.messages.find(e=>e.id===id);
    if(!row)return;
    row.read=true;this.data.opened=id;this.persist();
  }
  acknowledgeCall(meetingId:string,id:AgentId){
    const m=this.live;
    if(!m||m.id!==meetingId||!m.seats.includes(id)||this.data.messages.some(e=>e.meeting===m.id&&e.from===id&&e.reference==='Xác nhận dự họp'))return;
    this.message(m.id,id,'Đã nhận lịch giao ban. Tôi đang đến phòng họp tầng 2.','Quy tắc','Xác nhận dự họp');
    this.persist();
  }
  quickMeeting(){
    if(this.live&&!this.scheduled)return;
    this.startMeeting([...departmentHeads],this.id(),'Giao ban ngay','all',true);
    this.persist();
  }
  private startMeeting(ids:AgentId[],request:string,agenda='',thread='all',immediate=false){
    const participants=unique(ids);
    if(!participants.length)throw Error('Cần chọn người tham dự.');
    const query=normalize(agenda),delay=query.match(/(?:sau|trong) (\d+) phut/);
    const now=this.data.business.now, midnight=now-now%1440;
    const hour=agenda.toLowerCase().match(/\b(\d{1,2})\s*(?:h(?!\p{L})|giờ|gio|:)\s*(\d{1,2})?/u);
    const tomorrow=/\bmai\b/.test(query);
    const start=hour||tomorrow?midnight+(tomorrow?1440:0)+Number(hour?.[1]??9)*60+Number(hour?.[2]??0):now+Number(delay?.[1]??0);
    const explain=(text:string)=>this.message(request,'A05',text,'Thư ký',groupName,thread);
    if(Number(hour?.[1])>23||Number(hour?.[2])>59||!Number.isSafeInteger(start))return explain('Vui lòng chọn giờ hợp lệ từ hiện tại hoặc đặt lịch ngày mai.');
    if(start<now){
      this.data.invitations[thread]={targets:participants,place:'Tầng 2',when:'ngày mai '+time(start),agenda,missing:'date'};
      return explain('Đã qua giờ này. Đặt lịch ngày mai lúc '+time(start)+' nhé?');
    }
    if(!immediate&&!officeHours(start%1440)&&start%1440>=720){
      const when=start%1440<810?(tomorrow?'ngày mai ':'')+'13:30':'ngày mai 09:00';
      this.data.invitations[thread]={targets:participants,place:'Tầng 2',when,agenda,missing:'confirmation'};
      return explain('Khối hành chính đang nghỉ. Đặt lịch '+when+' nhé?');
    }
    if(!immediate&&start%1440<540){
      this.data.invitations[thread]={targets:participants,place:'Tầng 2',when:tomorrow?'ngày mai 09:00':'09:00',agenda,missing:'confirmation'};
      return explain('Khối hành chính làm việc từ 09:00. Đặt lịch '+participants.map(nameOf).join(', ')+' tại tầng 2 lúc 09:00 nhé?');
    }
    if(this.live?.state==='active'&&/doi lich|doi gio/.test(query))return explain('Cuộc họp đã bắt đầu. Hãy kết thúc trước khi đặt lịch mới.');
    const m:Meeting=(immediate?undefined:this.live)??{id:this.id(),participants:[],seats:[],state:'requested',start,baseline:{...this.data.ops},remote:[],agenda,invitedBy:'A02',urgent:/\b(gap|ngay|khan)\b/.test(query)};
    if((hour||delay||tomorrow)&&m.state!=='active'){m.start=start;m.agenda=agenda;m.state='requested';}
    if(!this.live||immediate)this.data.meetings.push(m);
    for(const id of participants){
      if(m.participants.includes(id))continue;
      m.participants.push(id);
      if(agent(id)?.npc&&m.seats.length<12)m.seats.push(id);else m.remote.push(id);
    }
    return this.message(request,'A05',(m.urgent?'Họp gấp':'Mời họp')+' tầng 2 · '+time(m.start)+(m.start>=midnight+1440?' ngày mai':'')+' · '+(participants.length>5?participants.length+' đại diện':participants.map(nameOf).join(', '))+'.','Thư ký',groupName,thread);
  }
  prepare(){
    if(this.live?.state!=='requested'||this.scheduled)return;
    this.live.state='preparing';this.persist();
  }
  invite(ids:AgentId[]){
    if(this.live&&ids.every(id=>this.live!.participants.includes(id)))return;
    const request=this.id();this.startMeeting(ids,request);this.persist();
  }
  start(){
    const m=this.live;if(!m||m.state==='active'||!this.canDiscuss)return;
    m.state='active';this.message(this.id(),'A05','Khai mạc. Thành viên chưa tới có thể gửi báo cáo từ xa.','Thư ký','Tầng 2');
    this.persist();
  }
  minutes(id:string){
    const s=this.data,m=s.meetings.find(item=>item.id===id);
    if(!m)return {summary:'',full:''};
    if(m.report)return m.report;
    const current=metrics(s.ops,7),before=m.baseline&&metrics(m.baseline,7);
    const deltas=(['revenue','occupancy','adr','revpar'] as const).map((k,i)=>{
      const label=['Doanh thu (triệu ₫)','Công suất (%)','ADR (triệu ₫)','RevPAR (triệu ₫)'][i];
      const previous=before?.[k];
      return label+' · '+(previous==null?'':fmt(previous)+' → ')+(current[k]==null?'Chưa đủ dữ liệu':fmt(current[k]));
    });
    const decisions=s.decisions.filter(d=>d.meeting===id);
    const proposals=s.business.proposals.filter(p=>p.meeting===id);
    const open=proposals.filter(p=>!p.signedBy&&p.status!=='SUPERSEDED');
    const signed=decisions.filter(d=>d.status!=='pending'&&d.status!=='superseded').map(d=>d.change.title+' · '+decisionLabels[d.status]);
    const record=recordTurns(s,id);
    const summary=['Aurelia Grand Saigon · Biên bản',new Date(m.start*60000).toISOString().slice(0,10)+' · '+time(m.start)+' – '+(m.end?time(m.end):'Đang diễn ra'),
      m.agenda||'Họp điều hành',...reconcileReport(record,s.business,id),'Dự phóng 7 ngày tại lúc mời và lúc ghi nhận',...deltas,
      'Quyết định',...[...signed,...proposals.filter(p=>p.signedBy).map(p=>p.title+' · '+p.decision)],
      !signed.length&&!proposals.some(p=>p.signedBy)?'Chưa có quyết định.':'',
      'Chưa thống nhất và rủi ro',...open.map(p=>p.title+' · '+p.objection),...decisions.filter(d=>d.status==='pending').map(d=>d.change.title+' · Chờ duyệt'),
      'Kế hoạch, người phụ trách và hạn xử lý',businessSummary(s.business,id)||'Chưa giao nhiệm vụ.'].filter(Boolean).join('\n');
    return {summary,full:summary+'\n\nDiễn biến cuộc họp\n'+record.lines.join('\n\n')};
  }
  end(cancel=false){
    const m=this.live;if(!m)return;
    m.end=this.data.minute;m.state=cancel?'cancelled':'ended';
    m.report=this.minutes(m.id);
    const items=this.data.messages.filter(e=>e.meeting===m.id&&e.from!=='A02'&&e.from!=='A05');
    const decisions=this.data.decisions.filter(d=>d.meeting===m.id);
    const notes=decisions.map(d=>d.owner+' · '+d.change.title+' · '+decisionLabels[d.status]).join('\n');
    const last=items.at(-1);
    this.message(this.id(),'A05',(cancel?'Hủy triệu tập':'Kết thúc cuộc họp')+' · '+m.participants.map(nameOf).join(', ')+
      '. '+items.length+' ý kiến.'+(last?'\n'+last.from+' · '+last.body:'')+'\n'+notes+'\n'+businessSummary(this.data.business,m.id),'Thư ký','Biên bản','all',m.id);
    this.persist();
  }
  dial(ids:AgentId[],incoming?:AgentId){
    if(this.call)throw Error('Cuộc gọi đang diễn ra. Hãy kết thúc trước khi gọi tiếp.');
    const participants=unique(incoming?[incoming]:ids).filter(id=>person(id));
    if((ids.length||incoming)&&!participants.length)throw Error('Người nhận không thuộc danh bạ nhân viên.');
    const group=!incoming&&(!ids.length||ids.length>1);
    const call:Call={id:this.id(),caller:incoming??'A02',group,participants,
      state:incoming?'ringing':'connecting',members:{}};
    // A group retains its own identity even when only a duty officer answers.
    const team:AgentId[]=participants.length?participants:['A05','A31','A33','A35'];
    for(const id of team){
      const available=duty(id,this.data.minute)?.working;
      const occupied=this.live?.state==='active'&&this.live.participants.includes(id);
      call.members[id]=!available?'absent':occupied?'busy':'ringing';
    }
    this.data.calls.push(call);this.persist();
  }
  connectCall(id:string){
    const c=this.call;
    if(!c||c.id!==id||!['connecting','ringing'].includes(c.state))return;
    const members=Object.keys(c.members) as AgentId[];
    const ready=members.filter(i=>c.members[i]==='ringing');
    if(!ready.length){this.hangup(members.some(i=>c.members[i]==='busy')?'busy':'offline');return;}
    c.receiver=ready[0];c.connectedAt=Date.now();c.state='active';
    for(const i of ready)c.members[i]=!c.participants.length&&i!==c.receiver?'ended':'active';
    const who=person(c.receiver)!;
    this.message(id,c.receiver,'Em là '+who.name+' · '+who.title+'. Em đang nghe ạ.','Quy tắc','Cuộc gọi',id);
    this.persist();
  }
  hangup(reason:Call['reason']='ended'){
    const c=this.call;if(!c)return;
    c.endedAt=Date.now();c.state='ended';c.reason=reason;
    for(const id of Object.keys(c.members) as AgentId[])if(['ringing','active'].includes(c.members[id]!))c.members[id]='ended';
    this.persist();
  }
  private propose(change:Change,request:string,owner:AgentId){
    applyChange(this.data.ops,change); // Validate against the snapshot without committing.
    if(this.pending)this.pending.status='superseded';
    this.data.decisions.push({id:this.id(),request,change,owner,status:'pending',meeting:this.live?.id});
  }
  draft(change:Change){
    const id=this.id();
    this.propose(change,id,'A07');this.message(id,'A07',change.title+' · '+change.preview,'Quy tắc','Tài chính · Chờ GM');
    this.persist();
  }
  decide(id:string,approve:boolean,note:string,actor:AgentId='A02'){
    const item=this.pending,s=this.data;
    if(actor!=='A02'||item?.id!==id||!s.profile)throw Error('Chỉ GM có thể quyết định đề xuất đang chờ.');
    const comment=validate(note);
    if(approve){
      const result=applyChange(s.ops,item.change);syncOperations(s.business,result);item.before=s.ops;s.ops=result;
    }
    s.opened=undefined;
    item.status=approve?'approved':'rejected';item.note=comment;item.at=s.minute;
    this.message(item.request,'A05',decisionLabels[item.status]+' · '+item.change.title+' · '+item.owner+'\n'+comment,'Thư ký','Quyết định A02','all',item.meeting);
    this.persist();
  }
  undo(id:string){
    const s=this.data,d=s.decisions.find(x=>x.id===id);
    if(!d?.before||d.status!=='approved'||s.ops.version!==d.before.version+1)throw Error('Chỉ hoàn tác được quyết định gần nhất còn hiệu lực.');
    s.opened=undefined;
    const restored={...d.before,version:s.ops.version+1};syncOperations(s.business,restored);s.ops=restored;d.status='undone';
    if(this.pending)this.pending.status='superseded';
    this.message(d.request,'A05','Đã hoàn tác · '+d.change.title,'Thư ký','Quyết định A02','all',d.meeting);
    this.persist();
  }
  contact(id:string,raw:string){
    const s=this.data,text=validate(raw);
    if(!s.profile||!s.shift.work||this.blocked||this.call)throw Error('Chưa thể liên hệ. Kiểm tra ca trực hoặc cuộc gọi.');
    const answer=staffLine(s.shift.work,s.minute,id,text);
    const lead=employee(employee(id)?.boss??'');
    if(lead&&/^moi truong phong (len )?hop$/.test(normalize(text))){
      const invitation=this.send(text,[lead.role],true);
      if(invitation.duplicate)throw Error('Trưởng phòng đã có trong danh sách mời họp.');
      return invitation.rows[0];
    }
    if(answer.reminder)this.followUp(answer.reminder,s.minute);
    const request=this.id(),thread='staff/'+id;
    const gm=this.message(request,'A02',text,'GM',answer.name,thread);
    const response=this.message(request,answer.role,answer.body,'Quy tắc',answer.name,thread);
    for(const row of [gm,response]){row.meeting=undefined;row.phone=true;}
    this.persist();
    return response;
  }
  send(raw:string,directed:AgentId[]=[],phone=false){
    const text=validate(raw),s=this.data;
    if(!s.profile)throw Error('Cần tạo hồ sơ GM.');
    const to=unique(directed), thread=this.call?.id??(to.length?[...to].sort().join(','):'all');
    const history=s.routes.slice().reverse().filter(r=>r.thread===thread);
    const last=history.find(r=>r.targets.length);
    const opened=s.messages.find(e=>e.id===s.opened);
    const audience=this.call?.participants.filter(i=>this.call?.members[i]==='active')??to;
    const direct=phone&&audience.length>5?undefined:audience.length?audience:undefined;
    let plan=reason(text,s.ops,{targets:last?.targets??[],previous:history[0]?.command??'',directed:direct,
      exchange:s.challengeTurns===2?this.live?.participants:undefined,report:opened?.body,pending:this.pending?.change});
    const query=normalize(text);
    const noConsent=/\b(?:chua|khong|dung|khoan) (?:co |duoc |muon )?(?:phe )?(?:duyet|ky|chi|cam ket|trien khai|thuc hien)\b|chi (?:muon )?xem thu/.test(query);
    let agenda=text,answer='',remove:AgentId[]=[],delegate=false,answerBy:AgentId='A05';
    const memo=s.invitations[thread];
    const pending=memo&&!['cancelled','sent'].includes(memo.missing)?memo:undefined;
    const edit=!!this.live&&/^(?:doi lich|doi gio|doi sang|doi thanh|doi cuoc hop|doi lai|chuyen sang|them|bo)\b/.test(query)&&
      !/ngan sach|trieu|doanh thu/.test(query)&&!direct;
    const cancel=/^(huy di|khoan hop|hoan hop|thoi huy|thoi khoi|khong hop nua)\b/.test(query);
    const agree=/^(u|ok|duoc|dong y|co|dat di|vang|hen di|chot lich|dung roi)\b/.test(query);
    const group=/\b(tat ca|toan bo|cac bo phan|cac truong bo phan|moi phong ban|ca nhom|cac truong phong)\b/.test(query);
    const move=text.match(/(\d{1,2})\s*(?:h(?!\p{L})|giờ|gio|:)\s*(\d{1,2})?/iu);
    delegate=/cu hop truoc|hop truoc roi/.test(query)&&!!pending;
    if(pending&&/bao cao truoc/.test(query)){
      answer='Đã ghi yêu cầu xem báo cáo trước trên máy tính. Chưa gửi lời mời.';
    }else if(cancel){
      if(pending)pending.missing='cancelled';
      if(this.live&&!pending)plan={...plan,intent:'end',targets:['A05']};
      else answer='Đã ngừng yêu cầu. Không gửi thêm lời mời.';
    }else if(edit&&this.live){
      const heads:[RegExp,AgentId][]=[[/\b(hr|nhan su)\b/,'A25'],[/finance|cfo|tai chinh/,'A07'],[/marketing/,'A19'],[/f b|am thuc/,'A43'],[/sales/,'A16']];
      const find=(verb:string)=>heads.filter(([rx])=>rx.test((query.split(verb+' ')[1]??'').split(/\b(them|bo|doi)\b/)[0])).map(([,id])=>id);
      remove=find('bo');
      const targets=unique([...this.live.participants,...find('them')]).filter(i=>!remove.includes(i));
      if(this.live.state==='active'||!targets.length)answer='Không thể đổi lịch đang họp hoặc bỏ hết đại diện.';
      else plan={...plan,intent:'meet',targets};
    }else if(pending&&pending.targets.length&&(agree||delegate||move&&!/moi|hop/.test(query))){
      if(/them (f b|am thuc)/.test(query))pending.targets=unique([...pending.targets,'A43']);
      agenda='Mời họp '+(move?text:pending.when??'')+' · '+pending.agenda;
      plan={...plan,intent:'meet',targets:pending.targets};
    }else if(pending?.missing==='recipients'&&!/huy|khong|bao cao|duyet/.test(query)){
      const follow=reason('Mời họp '+text,s.ops,{targets:[],previous:''});
      if(follow.intent==='meet'){
        agenda=pending.agenda+' · '+text;
        plan=follow;
      }
    }
    if(!answer&&!cancel&&group&&(plan.intent==='meet'||pending?.missing==='recipients'||/\b(moi|trieu tap|ru|keu|goi)\b.*\bhop\b/.test(query))){
      const reps=reason('Mời họp tất cả bộ phận',s.ops,{targets:[],previous:''});
      plan={...plan,intent:'meet',targets:reps.targets};
    }
    if(!answer&&plan.intent==='clarify'&&/\b(di hop|hop nhe|moi hop|trieu tap|hop gap)\b/.test(query)){
      s.invitations[thread]={agenda:text,targets:[],place:'Tầng 2',missing:'recipients'};
      answer='Mời những bộ phận nào lên phòng họp tầng 2 ạ?';
    }
    if(/phong do|phong 405|ai vua sua/.test(query)&&/sua|nhan|xong|nghiem thu/.test(query)){
      answerBy=direct?.length===1?direct[0]:'A05';
      answer=repairAnswer(s.shift,answerBy);
    }
    if(!answer&&phone&&/\b(chi duong|duong nao|o dau|loi nao|di sao)\b/.test(query)){
      answer=/phong hop|thang|tang 2/.test(query)?'Qua lối bên phải khu trà, rẽ qua cửa thẻ rồi đi về cuối hành lang. Dùng thang nội bộ tới tầng 2.':'Mở sơ đồ dưới khung nhìn rồi chọn vị trí để xem đường đi.';
    }
    if(plan.intent!=='meet'&&/khach san hoi vang|khach thua|it khach|^bao cao di$/.test(query)&&!this.canDiscuss)answer='Giám đốc muốn xem doanh thu và công suất của kỳ nào ạ?';
    if(phone&&/quy vua roi|tuan truoc|thang truoc/.test(query)&&!pending){
      const span=period(s.minute,query.replace('quy vua roi','quy truoc')),k=aggregate(s.business.history,span,s.minute);
      answer=description(span)+' · '+k.sold+'/'+k.available+' đêm phòng đã bán. Xem báo cáo đầy đủ trên máy tính.';
    }
    const reschedule=edit||/doi lich|doi gio/.test(query);
    if(reschedule&&!edit&&this.live)plan={...plan,intent:'meet',targets:this.live.participants};
    const deny=/(khong|chua|dung) (can |muon )?(moi|hop|trieu tap|dat lich|huy|doi lich)/.test(query);
    if(noConsent&&['approve','end','meet'].includes(plan.intent)){
      answer='Đã ghi nhận yêu cầu xem trước. Không ký, chi tiền hay thay đổi lịch.';
    }
    if(answer&&this.call?.receiver&&!/phong do|phong 405/.test(query))answerBy=this.call.receiver;
    if(answer)plan={...plan,intent:'message',targets:[answerBy],proposal:undefined};
    else if(deny)plan={...plan,intent:'message',targets:['A05'],proposal:undefined,replies:[{from:'A05',source:groupName,text:'Đã ghi nhận. Lịch họp không thay đổi.'}]};
    else if(/huy (lich|hop|cuoc hop)/.test(query))plan={...plan,intent:'end',targets:['A05']};
    const targets=plan.targets;
    const duplicate=plan.intent==='meet'&&this.live&&!reschedule&&targets.length&&targets.every(i=>this.live!.participants.includes(i));
    if(duplicate){
      return {request:'',rows:[] as Entry[],version:s.ops.version,businessVersion:s.business.version,question:text,duplicate:true};
    }
    const request=this.id();
    s.opened=undefined;
    const privateChannel=!!direct;
    const invite=plan.intent==='meet'&&plan.targets.length>0;
    const gm=this.message(request,'A02',text,'GM','A02',thread);gm.phone=phone;
    let rows:Entry[]=[];
    if(answer){
      rows=[this.message(request,answerBy,answer,answerBy==='A05'?'Thư ký':'Quy tắc',groupName,thread)];
    }else if(deny){
      if(pending)pending.missing='cancelled';
      rows=[this.message(request,'A05',plan.replies[0].text,'Thư ký',groupName,thread)];
    }else if(invite){
      const response=this.startMeeting(plan.targets,request,agenda,thread);
      rows=[response];
      if(this.live&&response.body.includes('tầng 2 ·')){
        if(delegate){this.live.invitedBy='A05';response.body+=' Thư ký điều phối và gửi biên bản sau khi rà soát.';}
        const m=this.live;
        if(remove.length){
          m.participants=m.participants.filter(id=>!remove.includes(id));
          m.seats=m.participants.filter(id=>agent(id)?.npc).slice(0,12);
          m.remote=m.participants.filter(id=>!m.seats.includes(id));
          response.body+=' Đã rút lời mời '+remove.map(nameOf).join(', ')+'.';
        }
        s.invitations[thread]={agenda,place:'Tầng 2',when:time(m.start),targets:[...m.participants],missing:'sent',confirmed:s.minute};
      }
      gm.meeting=this.live?.id;
      plan={...plan,replies:[],proposal:undefined};
    }else if(plan.intent==='end'){
      plan={...plan,replies:[],proposal:undefined};
    }else if(!privateChannel&&(phone||!this.canDiscuss)){
      const officer=this.call?.receiver??'A05';
      const uncertain=plan.intent==='clarify'||/\b(vi sao|the nao|bao nhieu|co cach|tai sao|sao lai|lam sao|nen lam)\b/.test(query);
      plan={...plan,targets:uncertain?[]:[officer],intent:uncertain?'clarify':'message',tools:[],proposal:undefined,reason:'Trao đổi nội bộ',
        replies:[{from:officer,source:groupName,text:this.live?'Lời mời đã được ghi nhận. Mời vào phòng họp tầng 2 và chờ đại diện đến để trao đổi.':'Anh chị muốn em chuyển lời tới bộ phận nào ạ?'}]};
    }else{
      if(!privateChannel&&this.live?.state==='preparing')this.start();
      const prior=history.find(r=>!['meet','message','end'].includes(r.intent));
      const response=privateChannel||plan.intent==='challenge'&&!s.business.proposals.length||/\b(sql|http|bash|javascript|powershell)\b/.test(query)?undefined:
        analyze(s.business,text,prior?.command??'',{meeting:this.live?.id,request,targets:to});
      if(response){
        plan={...plan,intent:response.intent,targets:response.targets,reason:'Phân tích phiên · '+response.targets.map(nameOf).join(', '),
          tools:response.targets.map(id=>agent(id)!.tool),replies:response.replies,proposal:undefined};
        rows=plan.replies.map(r=>this.message(request,r.from,r.text,'Quy tắc',r.source,thread));
        if(response.board)for(const row of rows)row.board=response.board;
      }
    }
    s.routes.push({id:request,command:text,intent:plan.intent,targets:plan.targets,reason:plan.reason,confidence:plan.confidence,tools:plan.tools,days:plan.days,thread,version:s.ops.version});
    if(!rows.length)rows=plan.replies.map(reply=>this.message(request,reply.from,reply.text,'Quy tắc',reply.source,thread));
    if(plan.proposal)this.propose(plan.proposal,request,plan.targets[0]??'A67');
    if(['approve','reject'].includes(plan.intent))this.message(request,'A05',this.pending?'Vui lòng xem tác động và ký quyết định trên thẻ đề xuất.':'Chưa có đề xuất chờ ký.','Thư ký','Xác nhận A02',thread);
    if(plan.intent==='end'){
      const cancelling=cancel||query.includes('huy'),exists=!!this.live;
      this.end(cancelling);
      if(phone)rows.push(this.message(request,'A05',!exists?'Hiện không có cuộc họp.':cancelling?'Đã hủy lịch họp.':'Đã kết thúc họp. Biên bản có trên máy tính.','Thư ký',groupName,thread));
    }
    if(phone)for(const row of rows)row.phone=true;
    this.persist();
    return {rows,request,version:s.ops.version,businessVersion:s.business.version,question:text,duplicate:false};
  }
  isCurrent(turn:ReturnType<Workspace['send']>){
    return turn.request===this.data.routes.at(-1)?.id&&turn.version===this.data.ops.version&&turn.businessVersion===this.data.business.version;
  }
  routeRead(turn:ReturnType<Workspace['send']>,recipient:AgentId,intent:string){
    const route=this.data.routes.at(-1);
    if(!route||!this.isCurrent(turn)||route.intent!=='clarify'||!agent(recipient)||
      ['A02','A68'].includes(recipient)||!['question','report','challenge'].includes(intent))return false;
    // The model can suggest a specialist for an unclassified request. Only allow a scoped read.
    const challenge=intent==='challenge'&&/\b(phan bien|chat van|kiem chung|phan doi)\b/.test(normalize(turn.question));
    const result=reason(challenge?'Phản biện báo cáo':'Báo cáo tình hình',this.data.ops,{targets:[recipient],directed:[recipient],previous:turn.question});
    const reply=result.replies.find(r=>r.from===recipient);
    if(result.proposal||!reply)return false;
    route.reason='A68 · Qwen3 đề xuất '+nameOf(recipient);route.targets=[recipient];route.tools=result.tools;
    const phone=turn.rows.some(row=>row.phone);
    if(phone&&!person(recipient))return false;
    const row=this.message(turn.request,recipient,phone?'Em đã xác định nội dung thuộc '+nameOf(recipient)+'. Mời xem chi tiết tại máy tính.':reply.text,'Quy tắc',route.reason,route.thread);
    row.phone=phone;turn.rows.push(row);
    this.persist();return true;
  }
  annotate(turn:ReturnType<Workspace['send']>,id:AgentId,body?:string){
    const s=this.data,route=s.routes.at(-1);
    if(!route||!this.isCurrent(turn)||!agent(id)?.model||
      !turn.rows.some(e=>e.from===id)||s.messages.some(e=>e.request===turn.request&&e.from===id&&['Qwen3','Dự phòng'].includes(e.source)))return false;
    const valid=isAdvice(body);
    this.message(turn.request,id,valid?body:'Chưa nhận được nhận định hợp lệ. Số liệu từ quy tắc vẫn khả dụng.',
      valid?'Qwen3':'Dự phòng','Nhận định bổ sung',route.thread,turn.rows[0]?.meeting);
    this.persist();return true;
  }
  report(days:number){
    const k=metrics(this.data.ops,days),fmt=(n:number|null)=>n===null?'Thiếu dữ liệu':n.toLocaleString('vi-VN',{maximumFractionDigits:3});
    const row=this.message(this.id(),'A69','Doanh thu '+fmt(k.revenue)+' triệu ₫ · Công suất '+fmt(k.occupancy)+'% · ADR '+fmt(k.adr)+' · RevPAR '+fmt(k.revpar)+' triệu ₫.',
      'Quy tắc','BI · '+days+' ngày');
    row.report={days,values:k};
    this.persist();return row;
  }
}
export const decisionLabels={approved:'Đã duyệt',rejected:'Đã bác bỏ',pending:'Đang chờ GM',superseded:'Đã thay thế',undone:'Đã hoàn tác'};
export const contacts=(q:string,fold:(v:string)=>string)=>registry.filter(item=>fold([item.id,...item.name,...item.department,...item.aliases].join(' ')).includes(fold(q)));

