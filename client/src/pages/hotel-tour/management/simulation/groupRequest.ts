import {occupancy,type Inventory} from '../../roomLedger';
import {today} from './businessHistory';
import type {Business} from './businessEngine';
import type {Workflow} from './officeWork';
import type {AgentId} from './scenarios';

// The quotation is a simulation document. Approval does not sell rooms or post revenue.
type Check={by:AgentId;item:string;result:string;state:'ready'|'missing'|'blocked'};
type Edition={at:number;by:AgentId;guests:number;version:number;review:Check[];signed?:number};
export function groupReview(b:Business,stock:Inventory,w:Workflow,n=w.partySize??0){
  const day=today(b.now);
  const room=occupancy(stock,day);
  const available=room.rooms-room.sold;
  const beds=Math.ceil(n/2),crew=Math.ceil(n/12);
  const rate=room.adr??b.ops.rate*1e6;
  const meals=Math.max(0,b.service.tea-b.service.external);
  const kg=b.ops.batchPortions>0?b.ops.batchKg*n/b.ops.batchPortions:Infinity;
  const margin=(rate-b.ops.roomCost*1e6)*beds-kg*b.ops.kgCost*1e6;
  const checks:Check[]=[];
  function line(by:AgentId,item:string,result:string,ok:boolean,needsCount=true){
    const waiting=needsCount&&!n;
    checks.push({by,item,result:waiting?'Chờ số khách':result,state:waiting?'missing':ok?'ready':'blocked'});
  }
  line('A18','Nhận yêu cầu',n+' khách',true);
  line('A13','Quỹ PA01',available+' phòng còn nhận · '+Math.round(rate).toLocaleString('vi-VN')+' ₫/đêm',available>0,false);
  line('A16','Phòng đôi',beds+' / '+available+' phòng',beds<=available);
  line('A45','Nhà hàng',n+' / '+meals+' suất khả dụng',n<=meals);
  line('A44','Định lượng',Number.isFinite(kg)?kg.toFixed(2)+' kg':'Chưa có định lượng',Number.isFinite(kg)&&kg>0);
  line('A50','Kiểm kho',b.ops.stock+' kg trong kho',kg<=b.ops.stock&&w.materials);
  line('A27','Phân ca',crew+' / '+b.service.staff+' người',crew<=b.service.staff);
  line('A64','Lối xe sau',w.blockedRoute?'Lối đi bị chặn':'Thông tuyến',!w.blockedRoute,false);
  line('A21','Tài liệu',w.menuApproved?'Đã có thực đơn':'Chờ bếp chốt thực đơn',w.menuApproved,false);
  line('A07','Lãi góp dự kiến trước chi phí khác',Number.isFinite(margin)?Math.round(margin).toLocaleString('vi-VN')+' ₫':'Thiếu dữ kiện',Number.isFinite(margin)&&margin>=0);
  return checks;
}
export type GroupEditions=Edition[];
export function submitGroup(b:Business,stock:Inventory,w:Workflow,by:AgentId,n:number,version:number){
  if(by!=='A02'||!Number.isInteger(n)||n<1||n>999||version!==(w.editions?.length??0))return false;
  const last=w.editions?.at(-1);
  if(last?.signed||last?.guests===n&&JSON.stringify(last.review)===JSON.stringify(groupReview(b,stock,w,n)))return false;
  w.partySize=n;
  (w.editions??=[]).push({at:b.now,by,guests:n,version:version+1,review:groupReview(b,stock,w)});
  const job=w.tasks.find(t=>t.unit==='sales'&&t.slot===1&&t.status!=='done');
  if(job){
    job.output=n+' khách · '+Math.ceil(n/2)+' phòng đôi · chờ duyệt báo giá';
    job.history.push({at:b.now,who:'sales-4',step:'evidence',text:'Đã nhận số khách. Đối chiếu lại báo giá cho '+n+' người.'});
    job.rev++;
    if(job.status==='waiting'){
      job.reason='Đã có số khách, chờ đối chiếu';job.release=b.now;
    }
  }
  return true;
}
export function signGroup(b:Business,stock:Inventory,w:Workflow,by:AgentId,version:number){
  const last=w.editions?.at(-1);
  if(!last||by!=='A02'||version!==last.version||last.signed||last.guests!==w.partySize||
    last.review.some(v=>v.state!=='ready')||JSON.stringify(last.review)!==JSON.stringify(groupReview(b,stock,w)))return false;
  last.signed=b.now;
  return true;
}
