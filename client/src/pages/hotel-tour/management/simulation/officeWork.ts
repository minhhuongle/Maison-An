import {offices,roomById,spineZ} from '../../pa01';
import {exchange,reconcile,type Exchange,type OfficeInput} from './handover';
import type {Checkpoint} from './servicePosts';
import type {Floor} from '../../building';
import type {AgentId} from './scenarios';
import {person} from './staffDirectory';
import {iso,today} from './businessHistory';
import type {Business} from './businessEngine';
import {occupancy,type Inventory} from '../../roomLedger';

export const hhmm=(at:number)=>String(Math.floor(at%1440/60)).padStart(2,'0')+':'+String(at%60).padStart(2,'0');
type Spec = [string,string,number,number];
type Team = [string,string,AgentId[],Spec[]];
// Each item has a deliverable, a source to reconcile, a deadline and a processing budget.
// Physical positions are separate from the staff role directory.
export const plans:Team[]=[
 ['house','Buồng phòng',['A38','A39','A40','A41'],[
 ['Xếp lượt dọn','phòng vừa trả',600,34],['Xếp nghiệm thu','danh sách giám sát',680,54],['Kiểm đồ vải','xe vải sạch',870,102],['Đối chiếu minibar','phiếu bàn giao',970,237]]],
 ['engineering','Kỹ thuật & kho',['A62','A63','A52','A51'],[
 ['Phân loại phiếu sửa','tủ dụng cụ',610,36],['Lập lịch bảo trì','phòng dừng bán',680,68],['Dự trù vật tư','mức sử dụng',890,211],['Đối chiếu kiện giao','phiếu nhập',965,251]]],
 ['food','Bếp & F&B',['A44','A45','A46','A48'],[
 ['Kiểm định lượng','thực đơn đã duyệt',620,56],['Xếp bàn trà','chỗ còn nhận',700,82],['Xác nhận suất rooftop','công suất bếp',910,202],['Rà giá vốn','suất đã dùng',960,282]]],
 ['safety','An ninh',['A64','A64','A64','A64'],[
 ['Rà sổ giao ca','nhật ký trực',600,37],['Kiểm lịch giao hàng','cổng hậu',655,72],['Phân tuyến tuần tra','cửa cần kiểm',890,207],['Theo dõi kiến nghị','biên bản mở',970,300]]],
 ['finance','Kế toán',['A08','A09','A10','A11'],[
 ['Đối chiếu phiếu thu','sổ đêm phòng',600,42],['Rà dự toán','ngân sách',680,111],['Kiểm khoản chi lệch','phiếu ngoại lệ',902,230],['Tổng hợp dòng tiền','sổ thu chi',970,304]]],
 ['people','Nhân sự',['A26','A27','A28','A29'],[
 ['Rà hồ sơ ứng viên','yêu cầu kỹ năng',625,70],['Tìm ca trùng','bảng trực',660,92],['Kiểm công thiếu','lịch vào ca',910,211],['Lập lịch kèm cặp','bản kỹ năng',980,293]]],
 ['sales','Kinh doanh',['A14','A18','A17','A15'],[
 ['Kiểm lịch phòng','số đêm bán',611,51],['Soạn báo giá đoàn','số khách xác nhận',710,134],['Rà kênh đặt','giá bình quân',900,186],['Chốt sức chứa dự kiến','suất ăn và quỹ phòng',965,253]]],
 ['marketing','Marketing',['A20','A21','A22','A23'],[
 ['Phân loại phản hồi','sổ trải nghiệm',600,41],['Soạn hai bản trà chiều','thực đơn đã duyệt',660,82],['Tính chuyển đổi','lượt đặt từng kênh',900,220],['Soát nhận diện','bản nháp đầu tiên',960,256]]],
 ['admin','Hành chính',['A05','A04','A06','A03'],[
 ['So lịch họp','lịch điều hành',600,38],['Kiểm hồ sơ trình ký','bản dự toán',650,77],['Rà việc liên phòng','sổ bàn giao',930,241],['Tổng hợp báo cáo','kết quả các phòng',1005,321]]]
];
export type Worker={id:string;name:string;first:string;unit:string;role:AgentId;room:number;slot:number;boss:string;skill:string};
const staff:Worker[]=[];
const extra=['Hà Vy','Thành Vinh','Ánh Dương','Hồng Ngọc','Ngọc Mai','Trúc Ly','Vân Anh','Hải Đăng','Bảo Trân','Đức Huy','Nhật Nam','Thùy An'];
const leads=new Set(offices.map(o=>o.owner));
const field=new Set(['A38','A61','A63','A47','A49','A50','A62','A39','A37','A31','A65','A66']);
let n=0;
for(const office of offices){
 const [unit,,roles,work]=plans[office.index];
 for(const slot of [4,0,1,2,3]){
  const role=slot===4?office.owner as AgentId:roles[slot];
  const id=unit+'-'+slot;
  const primary=slot===4||(!field.has(role)&&!leads.has(role)&&!staff.some(w=>w.role===role));
  const name=primary?person(role)?.name??office.name:'Lê '+extra[n++%extra.length];
  staff.push({id,name,first:name.split(' ').at(-1)!,role,room:office.index,unit,slot,boss:unit+'-4',skill:slot===4?'Trưởng phòng':work[slot][0]});
 }
}
export const workforce=staff;
export const employee=(id:string)=>staff.find(s=>s.id===id);
type Status='assigned'|'active'|'consult'|'review'|'waiting'|'done';
export type Log={at:number;who:string;text:string;step:string};
export interface Job {
 id:string;unit:string;owner:string;assignee:string;leader:string;title:string;source:string;day:number;due:number;
 status:Status;progress:number;needed:number;delivered?:number;output:string;reason:string;release?:number;
 evidence?:{id:string;at:number;ref:string;outcome:string}[];
 exchange?:Exchange;history:Log[];rev:number;slot:number;submitted?:number;next:string;
}
export type WorkDay={day:number;at:number;rows:Job[];opening:number;added:number;verified:number;pending:number};
export interface Workflow {
 posts?:Checkpoint[];
 editions?:import('./groupRequest').GroupEditions;
 trips:Trip[];since:number;cursor:number;tasks:Job[];days:WorkDay[];announced:number;absent:string[];receipts:string[];
 busyUntil:number;blockedRoute:boolean;materials:boolean;menuApproved:boolean;partySize?:number;
}
export const newWork=(start:number):Workflow=>({trips:[],since:start,cursor:start-1,tasks:[],days:[],announced:-1,absent:[],receipts:[],busyUntil:0,blockedRoute:false,materials:true,menuApproved:false});
export const officeHours=(m:number)=>m>=540&&m<720||m>=810&&m<1020;
export function stageAt(at:number){
 const minute=at%1440;
 return minute<540?'Trước ca':minute<720?'Ca sáng':minute<810?'Nghỉ trưa':minute<1005?'Ca chiều':minute<1020?'Nộp báo cáo':'Đã chốt ca';
}
export const ratio=(t:Job)=>t.status==='done'?100:Math.min(99,Math.floor(100*t.progress/t.needed));
const say=(t:Job,at:number,who:string,step:string,text:string)=>{
 t.history.push({at,who,step,text}); t.rev++;
};
function sample(unit:string,slot:number,b:Business,stock:Inventory,day:number){
 const k=occupancy(stock,day), available=k.rooms-k.sold;
 const room=String(available)+' phòng còn bán', sold=k.sold+'/'+k.rooms+' phòng',tea=b.service.tea+' suất trà',people=b.service.staff+' người trong ca';
 const entries:Record<string,string[]> = {
  house:[room,sold,room,sold],engineering:[room,(24-k.rooms)+' phòng bảo trì',tea,room],
  food:[tea,tea,people,tea],safety:[people,'Lối giao nhận phía sau',people,room],
  finance:[k.net.toLocaleString('vi-VN')+' ₫ tiền phòng',sold,room,k.net.toLocaleString('vi-VN')+' ₫ phòng ròng'],
  people:[people,people,'Chờ trưởng ca xác nhận công',people],
  sales:[sold,room,'ADR '+(k.adr?.toLocaleString('vi-VN')??'—')+' ₫',room+' · '+tea],
  marketing:['Phản hồi cần đối soát',tea,sold,'Trà chiều · bản đã duyệt'],
  admin:[people,sold,room,people]
 };
 return entries[unit][slot];
}
function openDay(w:Workflow,at:number,b:Business,stock:Inventory){
 const day=today(at),base=day*1440;
 for(const worker of workforce.filter(p=>p.slot!==4)){
  const [title,source,deadline,needed]=plans[worker.room][3][worker.slot];
  const existing=w.tasks.find(t=>t.owner===worker.id&&t.status!=='done');
  if(existing){
   if(existing.history.at(-1)?.at===at)continue;
   existing.submitted=undefined;
   if(existing.status==='waiting'&&existing.release!==undefined&&existing.release<=at){
    existing.status='active';existing.reason='';existing.submitted=undefined;existing.needed=existing.progress+20;
   }
   const holder=employee(existing.assignee)!;
   if(w.absent.includes(holder.id)){
    say(existing,at,worker.boss,'cover',holder.first+' nghỉ. Tìm người nhận phần còn lại của '+title.toLocaleLowerCase('vi')+'.');
   }else say(existing,at,worker.boss,'resume',holder.first+', xử lý tiếp '+title.toLocaleLowerCase('vi')+'. '+(existing.reason||'Mở lại đúng bản hôm qua.'));
   continue;
  }
  const id=day+'/'+worker.id;
  if(w.tasks.some(t=>t.id===id))continue;
  const task:Job={id,unit:worker.unit,owner:worker.id,assignee:worker.id,leader:worker.boss,day,title,source,progress:0,needed,
    due:base+deadline,slot:worker.slot,status:'assigned',output:sample(worker.unit,worker.slot,b,stock,day),
    history:[],reason:'',rev:0,next:'Tiếp nhận từ trưởng phòng'};
  w.tasks.push(task);
 }
}
function advanceTask(w:Workflow,t:Job,at:number,busy:Set<AgentId>,input:OfficeInput){
 const p=employee(t.assignee)!,lead=employee(t.leader)!;
 if(t.status==='done')return;
 if(t.unit==='finance'&&t.reason.startsWith('Cần trưởng phòng đối chiếu'))return;
 if(t.exchange&&t.exchange.phase!=='filed'){exchange(w,t,at,staff,busy,input);return;}
 if(t.unit==='marketing'&&t.slot===0&&w.tasks.some(j=>j.exchange?.carrier===p.id&&j.exchange.phase!=='filed'))return;
 const managerAway=w.absent.includes(lead.id)||busy.has(lead.role);
 if(w.absent.includes(p.id)){
  if(managerAway)return;
  const deputy=staff.find(v=>v.unit===p.unit&&v.slot!==4&&v.id!==p.id&&!busy.has(v.role)&&
    !w.absent.includes(v.id)&&!w.tasks.some(a=>a.assignee===v.id&&a.status!=='done'));
  if(!deputy){if(!t.reason)t.reason='Vắng người · đang tìm người hỗ trợ';return;}
  t.assignee=deputy.id;
  if(t.reason.startsWith('Vắng người'))t.reason='';
  say(t,at,lead.id,'handover',deputy.first+', nhận giúp việc '+t.title.toLowerCase()+' của '+p.first+'. Giữ nguyên hạn và hồ sơ.');
  return;
 }
 if(t.reason.startsWith('Vắng người'))t.reason='';
 if(busy.has(p.role)&&p.name===person(p.role)?.name){t.reason='Đang họp · đã lưu việc';return;}
 if(t.reason.startsWith('Đang họp'))t.reason='';
 if(t.history.at(-1)?.step==='handover'){
  say(t,at,p.id,'receive','Em đã nhận hồ sơ '+t.source+'. Em tiếp tục từ phần đã lưu.');
  return;
 }
 if(t.status==='waiting'){
  if(t.release===undefined||at<=t.release)return;
  t.status='active';t.reason='';t.next='Hoàn thiện theo dữ liệu mới';t.needed=t.progress+20;
 }
 const since=at-(t.history.at(-1)?.at??at);
 if(t.status==='assigned'){
  if(managerAway){t.reason='Chờ người giao việc';return;}
  if(at%1440<540+t.slot*3)return;
  t.reason='';
  if(!t.history.some(e=>e.step==='assign')){
   say(t,at,lead.id,'assign',p.first+', '+t.title.toLocaleLowerCase('vi')+' theo '+t.source+'. Gửi trước '+hhmm(t.due)+' nhé.');
   return;
  }
  t.status='active';t.next='Đối chiếu '+t.source;
  say(t,at,p.id,'accept','Em nhận rồi. Em sẽ kiểm '+t.source+' và gửi lại bản đối chiếu.');return;
 }
 if(t.status==='consult'){
  if(managerAway){t.reason='Chờ trưởng phòng trở lại';return;}
  if(since<2)return;
  if(t.history.at(-1)?.step==='walk'){
    say(t,at,p.id,'ask',t.unit==='marketing'?'Bếp chưa chốt món mới. Em dùng thực đơn đã duyệt trước nhé?':'Em dùng '+t.source+' cho bản đầu được không ạ?');return;
  }
  say(t,at,lead.id,'reply',t.unit==='marketing'?'Được, gửi bản đầu cho tổ soát. Bản hai chờ bếp nhé.':'Được, ghi nguồn vào phiếu rồi gửi tôi kiểm lại.');
  t.reason='';t.status='active';t.next='Bổ sung nguồn và hoàn thiện bản đầu';return;
 }
 if(t.status==='review'){
  if(managerAway||!t.output){t.reason='Chờ nghiệm thu';return;}
  if(since<4)return;
  t.reason='';t.status='done';t.delivered=at;t.next='Đã nghiệm thu';
  say(t,at,lead.id,'verify','Đã kiểm '+t.title.toLowerCase()+'. Cảm ơn '+p.first+'.');return;
 }
 if(t.history.at(-1)?.step==='reply'&&since<=2)return;
 t.progress++;
 if(t.slot===1&&t.progress===8&&!(t.unit==='marketing'&&w.menuApproved)){
   exchange(w,t,at,staff,busy,input);return;
 }
 if(t.progress<t.needed)return;
 const pending=t.unit==='marketing'&&t.slot===1&&!w.menuApproved?'Bài đã chuyển soát · phương án thực đơn thứ hai chờ bếp':
    t.unit==='marketing'&&t.slot===2&&!w.receipts.includes('channels')?'Thiếu lượt truy cập theo kênh':
    t.unit==='sales'&&t.slot===1&&!w.partySize?'Chưa chốt số lượng khách đoàn':'';
 if(pending){
   t.reason=pending;t.status='waiting';t.next='Đối chiếu phản hồi ngày kế tiếp';
   say(t,at,p.id,'wait',pending);return;
 }
 t.status='review';t.next='Chờ trưởng phòng kiểm tra';
 say(t,at,p.id,'submit','Em gửi '+t.title.toLowerCase()+' · '+t.output+'.');
}

// Late evidence never completes a job on its own. Only an explicit GM review
// of an existing submission or released Marketing file may clear it overnight.
export function canReviewNight(t:Job,now:number){
 const hour=now%1440;
 return (hour>=1020||hour<540)&&!t.delivered&&!!t.output&&
   (t.status==='review'||t.unit==='marketing'&&t.status==='waiting'&&t.release!==undefined&&t.release<=now);
}
export function acceptNight(w:Workflow,id:string,version:number,who:AgentId,note:string){
 const task=w.tasks.find(t=>t.id===id),proof=note.trim();
 if(who!=='A02'||!task||task.rev!==version||!canReviewNight(task,w.cursor)||proof.length<12||proof.length>240)return false;
 task.output=proof;task.reason='';task.status='done';task.delivered=w.cursor;task.next='Đã nghiệm thu sau bàn giao ca tối';
 say(task,w.cursor,who,'night-review','Đã kiểm tra kết quả ca tối · '+proof);
 return true;
}

// Each handover references actual path progress in the shift, independent of the camera.
import {serviceSteps} from '../../coreLayout';
export type Stop={floor:Floor;height?:number;x:number;z:number;label:string;duration:number};
export interface Trip {id:string;caseId:string;actor:AgentId;stops:Stop[];step:number;fraction:number;
  stairs?:boolean;boardingAt?:number;clearedAt?:number;
  began:number;arrived?:number;finished?:number;waiting:number;reason:string;title:string;owner:AgentId}
const halt=(floor:Floor,x:number,z:number,label:string,duration=0):Stop=>({floor,x,z,label,duration});
const hall=halt(1,9.25,-9,'Chờ thang nội bộ');
const lift=halt(1,9.25,-11.6,'Vào cabin');
const ride=halt(2,9.25,-11.6,'Đang lên tầng 4',2);
const exit=halt(2,9.25,-9,'Ra khỏi cabin');
const room405=roomById('405')!;
const jobStop=(label:string,duration=0)=>halt(room405.floor,...room405.approach,label,duration);
const guestHall=[halt(2,9.25,spineZ(2),'Hành lang tầng 4'),halt(2,room405.x,spineZ(2),'Trước phòng 405'),jobStop('Cửa phòng 405')];
export function dispatch(kind:'linen'|'repair'|'tea'|'inspect',at:number,actor:AgentId,owner:AgentId):Trip{
 const isMorning=kind==='linen'||kind==='inspect',caseId=iso(today(at))+(isMorning?'-am':'-405');
 const path=kind==='repair'?[
   halt(1,8,-8.65,'Nhận dụng cụ từ kho'),halt(1,11.76,-8.6,'Đến cửa thang bộ'),
   ...serviceSteps.map(p=>({...halt(p.floor,p.x,p.z,'Đi thang bộ đến tầng 4'),height:p.y})),
   halt(2,11.76,-8.6,'Ra sảnh thang'),halt(2,9.25,-8.6,'Rẽ vào hành lang'),
   ...guestHall,jobStop('Kiểm tra điều hòa',1)]:
   kind==='tea'?[halt(1,2.27,-3.48,'Nhận khay'),halt(1,.32,-1.28,'Đang mang khay'),halt(1,-3.65,-1.2,'Mời trà khách chờ'),halt(1,-3.65,-1.2,'Phục vụ trà',1)]:
   kind==='inspect'?[halt(2,8.34,spineZ(2),'Nhận bàn giao'),...guestHall.slice(1),jobStop('Đối chiếu vải',2)]:
   [halt(1,-10.6,-15.1,'Nhận xe vải sạch'),halt(1,-10.6,spineZ(1),'Đẩy xe vải'),halt(1,5.08,spineZ(1),'Gọi thang'),
    hall,lift,ride,exit,...guestHall,jobStop('Bổ sung vải',3)];
 return {id:caseId+'/'+kind,caseId,actor,owner,stairs:kind==='repair',stops:path,step:0,fraction:0,began:at,waiting:0,reason:'',
   title:{linen:'Xe vải · Buồng phòng',repair:'Kỹ thuật · Phòng 405',tea:'Phục vụ trà',inspect:'Nghiệm thu phòng'}[kind]};
}
// Locate the vertical leg by geometry so restored trips don't depend on translated text.
export function cabinLeg(t:Trip){
 if(t.stairs)return;
 const i=t.stops.findIndex((p,n)=>n>0&&p.floor!==t.stops[n-1].floor);
 if(i<2||t.step<i-2||t.step>i||t.finished||t.step===i-2&&!t.fraction)return;
 return {from:t.stops[i-1].floor,to:t.stops[i].floor,
   ratio:t.step===i?1:t.step===i-1?t.fraction:0,
   doors:t.step!==i-1,boarding:t.step===i-2};
}
export function place(t:Trip){
 const a=t.stops[t.step],b=t.stops[t.step+1]??a;
 return {floor:t.stairs&&t.fraction>=.5?b.floor:a.floor,x:a.x+(b.x-a.x)*t.fraction,z:a.z+(b.z-a.z)*t.fraction,
  y:a.height!==undefined&&b.height!==undefined?a.height+(b.height-a.height)*t.fraction:undefined,
  elevation:b.floor!==a.floor?t.fraction:undefined,label:t.finished?'Đã bàn giao':t.reason||b.label};
}
export function drive(t:Trip,w:Workflow,at:number){
 if(t.finished||at<=t.began)return;
 let left=1;
 while(left>.00001&&t.step<t.stops.length-1){
  const a=t.stops[t.step],b=t.stops[t.step+1];
  t.reason=w.blockedRoute?'Lối đi bị chặn':'';
  const after=t.stops[t.step+2];
  if(!t.stairs&&!t.fraction&&after&&after.floor!==b.floor&&a.floor===b.floor){
    const taken=w.trips.some(other=>other!==t&&other.boardingAt!==undefined&&other.boardingAt<=at&&
      (other.clearedAt===undefined||other.clearedAt>=at));
    if(at<w.busyUntil||taken)t.reason='Chờ thang nội bộ';
    if(!t.reason)t.boardingAt=at;
  }
  if(t.reason){t.waiting++;return;}
  const speed=t.id.endsWith('linen')?1.12:1.56;
  const cost=b.duration||Math.max(.02,Math.hypot(b.x-a.x,b.z-a.z)/(2*speed));
  const spent=Math.min(left,cost*(1-t.fraction));
  t.fraction+=spent/cost;left-=spent;
  if(t.fraction>=.999999){
    if(!t.stairs&&t.stops[t.step-1]&&t.stops[t.step-1].floor!==a.floor)t.clearedAt=at;
    t.fraction=0;t.step++;
    if(t.step===t.stops.length-2)t.arrived=at;
  }
 }
 if(t.step===t.stops.length-1&&t.arrived)t.finished=at;
}
export function runOffices(w:Workflow,b:Business,stock:Inventory,until:number,busy:AgentId[],notify:(text:string,at:number)=>void,input:OfficeInput={}){
 const occupied=new Set(busy);
 for(let at=w.cursor+1;at<=until;at++){
  const m=at%1440,day=today(at);
  if(m===540||(w.since===at&&m>540&&m<1020))openDay(w,at,b,stock);
  if(officeHours(m)&&(at===until||m===540||m===1005))reconcile(w,input);
  for(const task of w.tasks){
   if(task.status==='done'&&task.delivered!<day*1440)continue;
   if(m===720&&task.status==='active')say(task,at,task.assignee,'pause','Đã lưu hồ sơ, nghỉ đến 13:30.');
   if(m===810&&task.status==='active')say(task,at,task.assignee,'back','Tiếp tục từ bản đã lưu.');
   if(officeHours(m)&&m!==810)advanceTask(w,task,at,occupied,input);
   if(m===1005&&!w.absent.includes(task.assignee)){
     task.submitted=at;say(task,at,task.assignee,'report',task.status==='done'?task.output:task.reason||task.next);
   }
  }
  if(m===1020&&!w.days.some(s=>s.day===day)){
   const rows=w.tasks.filter(t=>t.day<=day&&(t.delivered===undefined||today(t.delivered)===day));
   const pending=rows.filter(t=>t.status!=='done').length,added=rows.filter(t=>t.day===day).length;
   w.days.push({day,at,opening:rows.length-added,added,verified:rows.length-pending,pending,
     rows:structuredClone(rows)});
   w.announced=at;notify('Đã chốt việc lúc 17:00. Xem trạng thái tệp Word trong Báo cáo. Còn '+pending+' việc chưa giải quyết.',at);
  }
  // The next booking and kitchen updates are simulated inputs, never a signature.
  if(m===1080){
   w.menuApproved=w.materials;
   if(!w.receipts.includes('channels'))w.receipts.push('channels');
   for(const task of w.tasks.filter(t=>t.status==='waiting'&&t.release===undefined&&t.unit==='marketing'&&(t.slot===2||w.menuApproved))){
    task.release=at;task.reason='Đã có phản hồi, chờ hoàn thiện và nghiệm thu';
    say(task,at,task.slot===1?'food-0':'sales-2','evidence',task.slot===1?'Bếp chốt thực đơn bổ sung.':'Đã nhận báo cáo kênh.');
   }
  }
  w.cursor=at;
 }
}
