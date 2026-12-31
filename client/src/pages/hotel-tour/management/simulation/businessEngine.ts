import {openingFacts,type AgentId} from './scenarios';
import {createOperations,type Operations} from './operations';
import {agent} from './registry';
import {DAY,M,capacity,dayOf,iso,million,observe,random,today,vnd,when,type Daily,type Service,type Effects} from './businessHistory';

export type Family='growth'|'reviews'|'mice'|'staffing'|'savings'|'bundle';
type Status='DRAFT'|'REVIEWED'|'PENDING_APPROVAL'|'APPROVED'|'REJECTED'|'EXECUTING'|'COMPLETED'|'PARTIAL_FAILED'|'FAILED'|'SUPERSEDED';
interface Assignment {owner:AgentId;reviewer:AgentId;title:string;budget:number;criterion:string;body:string}
export interface Proposal {
  id:string;version:number;status:Status;family:Family;owner:AgentId;request?:string;meeting?:string;guests:number;serial:number;
  title:string;budget:number;basis:number;created:number;forecast:string;objection:string;assumptions:string;
  jobs:Assignment[];pool:boolean;channels:string[];count:number;replaces?:string;decision?:string;signedBy?:'A02';
}
export interface Task extends Assignment {
  id:string;proposal:string;depends:string[];due:number;finish:number;status:'queued'|'running'|'completed'|'failed'|'cancelled';
  spent:number;attempts:number;result?:string;error?:string
}
interface Artifact {
  id:string;session:string;task:string;owner:AgentId;generatedAt:number;version:number;source:string;title:string;body:string
}
interface Incident {
  id:string;owner:AgentId;at:number;title:string;consequence:string;deadline:number;status:'open'|'resolved'|'ignored';
  choice:string;impact:keyof Effects
}
export interface Business {
  sessionId:string;site:string;seed:number;now:number;paused:boolean;version:number;serial:number;
  ops:Operations;opening:{at:number;ops:Operations};history:Daily[];service:Service;nextService:Service;
  proposals:Proposal[];tasks:Task[];artifacts:Artifact[];incidents:Incident[];
  events:{id:string;at:number;reference:string;action:string;detail:string;version:number}[];
  snapshots?:{minute:number;balance:ReturnType<typeof ledger>;active:number;finished:number;open:number;version:number}[];
  checkpoints:{day:number;version:number;tasks:number}[];effects:Effects
}
export function createBusiness(sessionId:string,ops=createOperations(),seed=314159,start=today(Math.floor(Date.now()/60000)+420)):Business{
  const f=openingFacts(),date=new Date(start*86400000);
  const now=start*DAY+480;
  const history:Daily[]=[];
  for(let day=dayOf(date.getUTCFullYear()-2,0);day<start;day++) history.push(observe(ops,seed,day));
  const service={tea:f.tea,external:f.outsideTea,pool:f.pool-f.outsidePool,rooms:ops.rooms-ops.sold,staff:ops.staff,lifeguard:f.lifeguard>0};
  return {sessionId,site:'Aurelia Grand Saigon',seed,now,version:1,serial:0,paused:false,ops:{...ops},opening:{at:now,ops:{...ops}},
    history,service,nextService:{...service},
    proposals:[],tasks:[],artifacts:[],incidents:[],events:[],checkpoints:[],effects:{}};
}
const id=(b:Business,kind:string)=>b.sessionId+'-'+kind+(++b.serial);
function log(b:Business,reference:string,action:string,detail:string){
  b.events.push({id:id(b,'E'),reference,at:b.now,action,detail,version:b.version});
}
const active=(task:Task)=>task.status==='running'||task.status==='queued'||task.status==='failed';
// Capital acquisitions belong only to this running diorama, never the stored PMS.
const acquisitions=new WeakMap<Business,number>();
export function reserveExpansion(b:Business,value:number){
  if(value)acquisitions.set(b,value);else acquisitions.delete(b);
}
export function ledger(b:Business){
  const limit=Math.round(b.ops.budget*M);
  const held=b.tasks.reduce((n,t)=>n+(active(t)?t.budget:0),0);
  const spent=b.tasks.reduce((n,t)=>n+t.spent,Math.round(b.ops.spent*M))+(acquisitions.get(b)??0);
  return {limit,held,spent,available:limit-held-spent};
}
export function checkpoint(b:Business){
  const history=b.snapshots??=[];
  const entry={minute:b.now,balance:ledger(b),active:b.tasks.filter(active).length,
    finished:b.tasks.filter(t=>t.status==='completed').length,open:b.incidents.filter(i=>i.status==='open').length,version:b.version};
  const last=history.at(-1);
  if(last?.minute===b.now){history[history.length-1]=entry;return;}
  if(last&&last.version===entry.version&&last.active===entry.active&&last.finished===entry.finished&&last.open===entry.open&&
    last.balance.spent===entry.balance.spent&&last.balance.held===entry.balance.held)return;
  history.push(entry);
}
export function snapshotAt(b:Business,minute:number){
  if(!Number.isSafeInteger(minute)||minute>b.now)return;
  const found=b.snapshots?.slice().reverse().find(s=>s.minute<=minute);
  if(found)return {...found,balance:{...found.balance}};
}
export function syncOperations(b:Business,ops:Operations){
  if(ledger({...b,ops}).available<(acquisitions.get(b)??0))throw Error('Hạn mức không đủ bù các khoản đã giữ và chi.');
  b.ops={...ops};
  b.service.staff=ops.staff;
  b.nextService.staff=ops.staff;
  b.version++;
  log(b,'A02','OPS','Thay đổi định mức v'+ops.version+' · '+JSON.stringify(ops));
}
export function schedule(b:Business,input:Service){
  capacity(input);
  if(input.external>input.tea||input.rooms>b.ops.rooms||input.staff>b.ops.staff||typeof input.lifeguard!=='boolean')
    throw Error('Kiểm tra số suất, quỹ phòng và nhân sự có thể bố trí.');
  b.nextService={...input};
  b.service={...input};
  b.version++;
  log(b,'A02','SERVICE',JSON.stringify(input));
}
function putProposal(b:Business,draft:Omit<Proposal,'id'|'version'|'status'|'basis'|'created'|'serial'>,prior?:Proposal){
  if(!Number.isSafeInteger(draft.budget)||draft.budget<0||draft.budget>1e12||!agent(draft.owner)?.permissions.proposals.includes('budget'))throw Error('Chưa đủ căn cứ ngân sách.');
  const serial=b.serial;
  if(prior&&prior.status==='PENDING_APPROVAL'){
    prior.status='SUPERSEDED';log(b,prior.id,prior.status,'Đề xuất đã được thay thế');
  }
  const p:Proposal={...draft,serial,id:id(b,'P'),version:(prior?.version??0)+1,status:'DRAFT',created:b.now,basis:b.version};
  if(prior)p.replaces=prior.id;
  if(!p.meeting)delete p.meeting;
  if(!p.request)delete p.request;
  b.proposals.push(p);
  log(b,p.id,p.status,p.title+' · '+p.owner);
  p.status='REVIEWED';log(b,p.id,p.status,p.objection);
  p.status='PENDING_APPROVAL';log(b,p.id,p.status,p.forecast);
  return p;
}
export function refreshProposal(b:Business,p:Proposal){
  if(p.status!=='PENDING_APPROVAL')throw Error('Bản này không còn chờ ký.');
  return plan(b,p.family,p.budget,p.guests,p.pool,p.channels,{meeting:p.meeting,request:p.request},p);
}
function artifact(b:Business,p:Proposal,t:Task,body:string){
  const key=t.id+'-file';
  if(!b.artifacts.some(a=>a.id===key))b.artifacts.push({id:key,task:t.id,session:b.sessionId,owner:t.owner,title:t.title,
    body,generatedAt:b.now,version:p.version,source:p.id+' · '+p.assumptions});
  t.result=key;
}
export function sign(b:Business,key:string,accept:boolean,reason:string,actor:AgentId='A02'){
  const p=b.proposals.find(row=>row.id===key);
  if(actor!=='A02'||!p||p.status!=='PENDING_APPROVAL'||!reason.trim())throw Error('Cần GM xác nhận đúng bản đang chờ và ghi lý do.');
  if(accept){
    if(p.basis!==b.version)throw Error('Dữ liệu đã thay đổi. Hãy tính lại và kiểm tra bản mới.');
    // Recompute the signed preview from source records. Stored assignments are never an execution authority.
    const preview=plan({...b,proposals:[],events:[],serial:p.serial,now:p.created},p.family,p.budget,p.guests,p.pool,p.channels,{});
    if(['jobs','owner','count','forecast','objection','assumptions'].some(field=>
      JSON.stringify(preview[field as keyof Proposal])!==JSON.stringify(p[field as keyof Proposal])))
      throw Error('Dữ liệu phê duyệt không khớp. Hãy yêu cầu bản mới.');
    if(p.budget>ledger(b).available)throw Error('Thiếu '+vnd(p.budget-ledger(b).available)+'. Hãy giảm ngân sách.');
    if(p.family==='bundle'&&!p.count)throw Error('Chưa đủ năng lực. Hãy đổi lịch hoặc chỉ phục vụ trà.');
    if(p.family==='mice'&&(!p.guests||p.guests* b.ops.batchKg>b.ops.stock*b.ops.batchPortions))throw Error('Vượt tồn kho. Cần nhập thêm trước khi ký hoặc giảm quy mô đoàn.');
    if(p.family==='mice'&&Math.ceil(p.guests/12)>b.service.staff)throw Error('Cần bổ sung ca trước khi ký.');
    if(!p.jobs.length||p.jobs.some(j=>!agent(j.owner)||!agent(j.reviewer)||j.budget<0||!Number.isSafeInteger(j.budget))||
      p.jobs.reduce((n,j)=>n+j.budget,0)!==p.budget)throw Error('Phân bổ chi phí chưa khớp.');
  }
  p.status=accept?'APPROVED':'REJECTED';p.signedBy='A02';p.decision=reason.trim().slice(0,160);
  log(b,p.id,p.status,'A02 · '+p.decision);
  if(!accept)return;
  b.version++;
  const kickoff:Task={id:id(b,'T'),proposal:p.id,owner:p.owner,reviewer:'A07',title:'Kế hoạch · '+p.title,
    budget:0,spent:0,status:'completed',depends:[],due:b.now,finish:b.now,attempts:1,criterion:'Định danh, chủ trì, người duyệt, chi phí và tiến độ',body:p.forecast};
  b.tasks.push(kickoff);
  const tasks=p.jobs.map((job,i):Task=>({...job,id:id(b,'T'),proposal:p.id,depends:[kickoff.id],spent:0,
    due:b.now+(i+3)*60,finish:b.now+(i+1)*60,status:'queued',attempts:0}));
  b.tasks.push(...tasks);
  for(const t of tasks)log(b,t.id,'HOLD',p.id+' · '+vnd(t.budget));
  artifact(b,p,kickoff,[p.forecast,p.objection,'GM A02 · '+p.decision,...tasks.map(t=>[
    t.id,t.owner+' → '+t.reviewer,when(t.due),vnd(t.budget),t.title,t.criterion,'Sau '+t.depends.join(', ')].join(' · '))].join('\n'));
  p.status='EXECUTING';log(b,p.id,p.status,kickoff.result!);dispatch(b);
}
function dispatch(b:Business){
  // Concurrency and dependency gates are deterministic, independent of animation speed.
  let free=2-b.tasks.filter(t=>t.status==='running').length;
  for(const t of b.tasks){
    if(!free)break;
    if(t.status!=='queued'||!t.depends.every(id=>b.tasks.some(x=>x.id===id&&x.status==='completed')))continue;
    t.status='running';t.attempts++;t.finish=Math.max(t.finish,b.now+30);
    log(b,t.id,'START',t.owner+' · '+t.title);free--;
  }
}
function update(b:Business,p:Proposal){
  const jobs=b.tasks.filter(t=>t.proposal===p.id&&t.depends.length);
  if(jobs.some(t=>t.status==='queued'||t.status==='running'))return;
  const done=jobs.filter(t=>t.status==='completed').length;
  p.status=done===jobs.length?'COMPLETED':done?'PARTIAL_FAILED':'FAILED';
  log(b,p.id,p.status,done+'/'+jobs.length+' đầu việc đã nghiệm thu');
}
export function controlTask(b:Business,id:string,retry:boolean){
  const t=b.tasks.find(row=>row.id===id);
  if(!t||!active(t))throw Error('Tác vụ đã đóng.');
  const p=b.proposals.find(x=>x.id===t.proposal)!;
  if(retry){
    if(t.status!=='failed'||t.attempts>=3)throw Error('Đã đạt giới hạn thử lại.');
    t.status='queued';p.status='EXECUTING';t.finish=b.now+60*t.attempts;t.error=undefined;
    log(b,t.id,'RETRY',t.owner);
  }else{
    t.status='cancelled';log(b,t.id,'RELEASE',vnd(t.budget));update(b,p);
  }
  b.version++;dispatch(b);
}
function settle(b:Business,t:Task){
  const p=b.proposals.find(x=>x.id===t.proposal)!;
  const s=capacity(b.service);
  const e=b.effects;
  const blocked=p.family==='bundle'&&p.count>(p.pool?s.pool:s.teaOnly);
  if(blocked||t.finish>t.due||!t.body.trim()){
    t.status='failed';t.error=blocked?'Sức chứa đã thay đổi':t.finish>t.due?'Quá hạn, cần điều chỉnh kế hoạch':'Thiếu kết quả';
    log(b,t.id,'FAILED',t.error);
  }else{
    const chance=random(b.seed,today(b.now),b.serial+t.attempts);
    t.spent=Math.floor(t.budget*(.72+.25*chance));
    t.status='completed';
    e.spend=(e.spend??0)+t.spent;
    b.version++;
    if(p.family==='growth')e.leads=(e.leads??0)+Math.floor(t.spent/M*chance);
    if(p.family==='bundle'){
      e.packages=(e.packages??0)+p.count;e.leads=(e.leads??0)+p.count;
      b.service.rooms-=p.count;b.service.external+=p.count*2;
      if(p.pool)b.service.pool-=p.count*2;
    }
    if(p.family==='mice')e.banquet=(e.banquet??0)+p.guests;
    if(p.family==='reviews'||p.family==='staffing')e.health=(e.health??0)+Math.round(chance);
    if(p.family==='savings')e.savings=(e.savings??0)+Math.round(chance*b.ops.roomCost*M);
    artifact(b,p,t,t.body+'\nKiểm tra bởi '+t.reviewer+' · '+t.criterion+' · '+vnd(t.spent)+' đã chi. Kết quả đo khi chốt ngày.');
    log(b,t.id,'SPEND',vnd(t.spent)+' · '+t.result+' · hoàn '+vnd(t.budget-t.spent));
  }
  update(b,p);
}
function incident(b:Business,row:Daily){
  const can=(key:keyof Effects)=>!b.incidents.some(e=>e.impact===key&&b.now-e.at<3*DAY);
  const add=(impact:keyof Effects,owner:AgentId,title:string,choice:string,consequence:string)=>{
    b.incidents.push({id:id(b,'C'),at:b.now,owner,title,choice,consequence,impact,status:'open',deadline:b.now+12*60});
    log(b,owner,'ALERT',title);
  };
  if(!capacity(b.service).pool&&can('leads'))add('leads','A65','Hết khả năng nhận gói hồ bơi','Giới thiệu trà chiều','Mất một lượt đặt');
  else if(row.staff<b.ops.requiredStaff&&can('incidents'))add('incidents','A27','Thiếu '+(b.ops.requiredStaff-row.staff)+' ca','Điều phối lại ưu tiên','Thêm một phản ánh do chờ');
  else if(row.stock<b.ops.stock*.84&&can('costFactor'))add('costFactor','A49','Tồn khả dụng còn '+row.stock+' kg, báo giá gấp tăng 8%','Xin lại báo giá','Tăng 8% giá vốn F&B ngày mai');
  else if(row.sold>row.available*.7&&can('lostLeads'))add('lostLeads','A18','Đoàn sát ngày khi quỹ trống còn '+(row.available-row.sold),'Xác minh số phòng','Mất tối đa hai đêm bán');
  else if(row.complaints&&can('health'))add('health','A56','Có '+row.complaints+' phản ánh','Chuyển CSKH xử lý','Tăng thêm một phản ánh');
}
export function resolveIncident(b:Business,key:string,accept:boolean){
  const item=b.incidents.find(i=>i.id===key&&i.status==='open');
  if(!item)return;
  item.status=accept?'resolved':'ignored';
  if(!accept){
    const e=b.effects;
    if(item.impact==='costFactor')e.costFactor=1.08;
    else if(item.impact==='lostLeads'||item.impact==='leads')e.lostLeads=(e.lostLeads??0)+(item.impact==='leads'?1:2);
    else e.incidents=(e.incidents??0)+1;
  }
  b.version++;log(b,item.id,item.status,accept?item.choice:item.consequence);
}
export function advance(b:Business,minutes:number){
  if(!Number.isSafeInteger(minutes)||minutes<=0||minutes>366*DAY)throw Error('Chọn mốc tương lai trong 366 ngày, có thể tua tiếp nhiều lần.');
  const until=b.now+minutes;
  while(b.now<until){
    const midnight=(today(b.now)+1)*DAY;
    let next=Math.min(until,midnight);
    for(const t of b.tasks)if(t.status==='running')next=Math.min(next,t.finish);
    for(const i of b.incidents)if(i.status==='open')next=Math.min(next,i.deadline);
    if(next<=b.now)throw Error('Cần khôi phục mốc thời gian hợp lệ.');
    b.now=next;
    if(b.now===midnight){
      const day=today(b.now)-1, row=observe(b.ops,b.seed,day,{...b.effects,outside:b.nextService.external});
      b.history.push(row);b.effects={};b.version++;
      b.checkpoints.push({day,version:b.version,tasks:b.tasks.length});
      log(b,iso(day),'CLOSE',row.event+' · '+vnd(row.profit));incident(b,row);
      b.service={...b.nextService};
    }
    for(const i of b.incidents)if(i.status==='open'&&i.deadline<=b.now)resolveIncident(b,i.id,false);
    for(const t of b.tasks)if(t.status==='running'&&t.finish<=b.now)settle(b,t);
    dispatch(b);checkpoint(b);
  }
}

// Planning assumptions are scenario-independent, inspectable, and priced in VND.
export const channels=['TikTok','Facebook','MoMo'];
const owners:Record<Family,AgentId>={growth:'A19',reviews:'A03',mice:'A03',staffing:'A25',savings:'A07',bundle:'A19'};
const titles:Record<Family,string>={growth:'Tăng đặt phòng trực tiếp',reviews:'Khôi phục trải nghiệm khách',
  mice:'Sự kiện MICE',staffing:'Cân tải ca',savings:'Bảo vệ ADR',bundle:'Gói cuối tuần'};
export interface InputContext {meeting?:string;request?:string;targets?:AgentId[]}
export function plan(b:Business,family:Family,budget:number,guests:number,pool:boolean,selected:string[],ctx:InputContext,prior?:Proposal){
  if(!Object.prototype.hasOwnProperty.call(owners,family)||!Array.isArray(selected)||!selected.length||new Set(selected).size!==selected.length||
     selected.some(c=>!channels.includes(c))||!Number.isSafeInteger(guests)||guests<0||guests>10000)
    throw Error('Thông số kế hoạch không hợp lệ.');
  const jobs:Assignment[]=[],s=capacity(b.service),ops=b.ops;
  const last=b.history.slice(-7);
  const concerns=last.reduce((n,r)=>n+r.complaints,0);
  const volume=last.reduce((n,r)=>n+r.sold,0);
  const slot=pool?s.pool:s.teaOnly;
  const count=family==='bundle'?slot:0;
  const add=(owner:AgentId,reviewer:AgentId,title:string,criterion:string,body:string,amount=budget)=>{
    jobs.push({owner,reviewer,title,budget:amount,criterion,body});
  };
  const margin=Math.round(M*(ops.rate*(1-ops.discount/100)-ops.roomCost));
  const assumptions='Định mức v'+b.version+' · '+iso(today(b.now))+' · '+b.site+' · VND';
  let forecast='',objection='';
  const title=titles[family]+(family==='mice'?' · '+guests+' khách':family==='bundle'?pool?' · trà và hồ':' · chỉ trà':'');
  if(family==='growth'){
    const expected=Math.min(Math.floor(budget/(2*M)),Math.max(0,ops.rooms-ops.sold));
    const rate=budget?((expected*margin-budget)*100/budget).toFixed(1)+'%':'chưa có chi phí';
    forecast='Giả định 2 triệu ₫ thu hút một đêm bán, dự kiến thêm '+expected+' đêm. Lãi góp mỗi đêm trước chi phí kênh '+million(margin)+'. ROI dự kiến '+rate+'.';
    objection='A07 · Phải đo đặt mới sau hoàn hủy trước khi nhân rộng. Nếu chỉ đạt nửa số đêm, lãi góp trừ chi phí chiến dịch còn '+million(Math.floor(expected/2)*margin-budget)+'.';
    selected.forEach((channel,i)=>{
      const time=when((today(b.now)+1)*DAY+600+i*180);
      const cta='Khám phá '+b.site+' và hỏi lễ tân về quỹ phòng còn trống.';
      const creative=[
        '0–3 s · Quay cửa sảnh đón nắng. 3–10 s · Theo khách lên phòng và mở rèm nhìn ra thành phố. 10–15 s · Cận cảnh bàn trà. '+cta,
        'Một buổi chiều giữa Sài Gòn, từ ô cửa phòng đến bàn trà ấm. Dành một ngày chậm lại cùng người thân. '+cta,
        'Phiếu dịch vụ · MA-'+b.serial+' · Giảm chi phí dịch vụ trà 100.000 ₫ cho mỗi giao dịch từ 1 triệu ₫. Một lần mỗi khách. Tối đa '+Math.floor(budget/selected.length/100000)+' lượt. Không có giá trị giao dịch thật.'
      ];
      const index=channels.indexOf(channel);
      add((['A21','A20','A19'] as const)[index],'A22',channel+' · bản thảo','Đối soát lượt đặt qua '+channel,
        'Lịch đề xuất '+time+' · '+creative[index]+' Không phát hành ra ngoài.',
        Math.floor(budget/selected.length)+(i<budget%selected.length?1:0));
    });
  }else if(family==='mice'){
    const seats=openingFacts().seats;
    const turns=Math.ceil(guests/seats),staff=Math.ceil(guests/12),kg=guests*ops.batchKg/ops.batchPortions;
    forecast=guests+' khách · '+turns+' lượt phục vụ ('+seats+' ghế/lượt), '+staff+' nhân viên, '+kg.toFixed(2)+' kg nguyên liệu. Báo giá '+million(guests*430000)+' theo 430.000 ₫/khách.';
    objection='A64 · Xác minh lối thoát hiểm và lịch sảnh. '+(kg>ops.stock?'Thiếu '+(kg-ops.stock).toFixed(2)+' kg, chưa thể ký.':'Tồn hiện tại '+ops.stock+' kg.')+
      (staff>ops.staff?' Cần bổ sung ca trước triển khai.':'');
    add('A18','A43','Đề án tiệc và báo giá','Đủ nguyên liệu và sức chứa theo lượt',forecast+' '+objection+
      ' Họp an ninh trước sự kiện một giờ. Đặt lại bàn 30 phút sau mỗi lượt. Phòng lưu trú cần báo số đêm riêng, hiện còn '+b.service.rooms+' phòng.');
  }else if(family==='staffing'){
    const missing=Math.max(0,ops.requiredStaff-ops.staff);
    forecast='Thiếu '+missing+' ca 8 giờ, chi phí bổ sung '+million(missing*8*ops.hourlyWage*M)+'. Rà lại tải trước khi thuê ngoài.';
    objection='A03 · Chưa có bảng chấm công từng người. Không dùng số liệu tổng để suy đoán nghỉ việc.';
    add('A27','A25','Lịch điều phối thử nghiệm','Không bỏ trống lễ tân và cứu hộ',forecast+' '+objection+
      ' Khung cao điểm 14–17 giờ. Luân phiên nhân sự đã học nghiệp vụ. Trưởng ca kiểm tra hàng chờ mỗi 30 phút. Đánh giá qua số phản ánh.');
  }else if(family==='reviews'){
    forecast='7 ngày có '+concerns+' phản ánh. Mục tiêu giảm một trường hợp trong ngày thử nghiệm.';
    objection='A56 · Chỉ mời nhận xét tự nguyện sau phục vụ. Không thưởng theo điểm, không tạo đánh giá giả.';
    add('A56','A23','Phản hồi Google Maps','Đối chiếu với tổ phục vụ trước khi phản hồi',forecast+' '+objection+
      '\nBuồng phòng · Rất tiếc trải nghiệm chưa trọn vẹn. Xin phép chuyển thông tin cho trưởng buồng kiểm tra lại.\nẨm thực · Cảm ơn quý khách đã góp ý. Nhà hàng sẽ đối chiếu thời gian phục vụ để cải thiện.\nCập nhật giờ phục vụ và ảnh có quyền sử dụng. Mời mọi khách nhận xét trung thực.');
  }else if(family==='savings'){
    forecast='Đã bán '+volume+' đêm trong 7 ngày. Giảm 5% biến phí phòng với cùng ADR có thể tiết kiệm '+million(.05*ops.roomCost*volume*M)+'.';
    objection='A50 · Cần biên bản kiểm kê để phân biệt thất thoát và sai số chứng từ.';
    add('A49','A10','Rà định mức mua','Đối chiếu đơn giá và phiếu xuất',forecast+' '+objection+' Tồn định mức '+ops.stock+' kg. Kiểm kê cuối ca, lấy hai báo giá và kiểm tra chi phí theo đêm trước khi thay nhà cung cấp.');
  }else{
    forecast='Ưu tiên '+count+' gói cho hai khách/gói. Giữ giá phòng, kèm hai suất trà'+(pool?' và hai chỗ hồ bơi':'')+'. Giá vốn trà tham chiếu '+million(count*230000)+'.';
    objection='A65 · '+(b.service.lifeguard?'Kiểm tra ca cứu hộ khi thực thi.':'Thiếu ca cứu hộ, chuyển sang gói chỉ trà.')+' Trần chỉ trà '+s.teaOnly+'.';
    add('A43','A13','Kế hoạch cuối tuần','Không vượt trần gói, bảo toàn giá niêm yết',forecast+' '+objection+' Nhận giữ chỗ theo khung giờ, ngưng khi đạt trần. Đối soát doanh thu phòng và suất trà tặng riêng.');
  }
  return putProposal(b,{family,budget,guests,pool,channels:selected,request:ctx.request,meeting:ctx.meeting??prior?.meeting,
    title,owner:owners[family],forecast,objection,assumptions,jobs,count},prior);
}
export function businessSummary(b:Business,meeting?:string){
  return b.proposals.filter(p=>!meeting||p.meeting===meeting).map(p=>{
    const jobs=b.tasks.filter(t=>t.proposal===p.id&&t.depends.length);
    const due=jobs.filter(active).map(t=>t.due);
    return [p.title+' v'+p.version+' · '+p.owner+' · '+p.status,p.forecast,p.objection,
      p.decision?'A02 · '+p.decision:'Chưa ký',
      ...jobs.map(t=>t.owner+' · '+t.title+' · '+when(t.due)+' · '+t.status),
      due.length?'Họp lại '+when(Math.max(...due)):''].filter(Boolean).join('\n');
  }).join('\n');
}
