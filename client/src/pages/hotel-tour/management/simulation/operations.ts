import { openingFacts } from './scenarios';
import { revenueDefaults, round } from './revenue';

// Session values are in VND millions, kilograms and daily room-nights.
// Period filters project the current run rate. They never import historical case revenue.
export interface Operations {
  version:number;
  rooms:number;
  sold:number;
  rate:number;
  discount:number;
  roomCost:number;
  fixedMonthly:number;
  commission:number;
  budget:number;
  spent:number;
  stock:number;
  batchKg:number;
  batchPortions:number;
  kgCost:number;
  staff:number;
  requiredStaff:number;
  hourlyWage:number;
}
export function createOperations():Operations {
  const f=openingFacts();
  return {
    version:1,rooms:f.rooms,sold:f.nights,rate:f.rate,discount:0,roomCost:revenueDefaults.roomCost,
    fixedMonthly:f.fixed,commission:f.commission,budget:f.budget,spent:f.spent,
    stock:f.stock,batchKg:f.ingredient,batchPortions:f.portions,kgCost:f.unitCost,
    staff:f.staff,requiredStaff:f.requiredStaff,hourlyWage:f.wage,
  };
}
export type Change={
  title:string;
  preview:string;
  kind:'discount'|'rate'|'budget'|'purchase'|'staff';
  value:number;
  version:number;
};
export const fmt=(n:number|null)=>n===null||!Number.isFinite(n)?'chưa đủ dữ liệu':
  new Intl.NumberFormat('vi-VN',{maximumFractionDigits:4}).format(n);
export const nonnegative=(n:number)=>Number.isFinite(n)&&n>=0;
const count=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const finite=(n:number)=>Number.isFinite(n)?round(n):null;
export function metrics(ops:Operations,days:number){
  const {rooms,sold,rate,discount}=ops;
  const valid=count(rooms)&&count(sold)&&rooms>=sold&&count(days)&&days>0&&days<=365;
  const occupancy=valid&&rooms>0?finite(sold/rooms*100):null;
  const revenue=valid&&nonnegative(rate)&&nonnegative(discount)&&discount<=100?
    finite(rate*(1-discount/100)*sold*days):null;
  return {
    occupancy, revenue,
    adr:revenue!==null&&sold>0?finite(revenue/(sold*days)):null,
    revpar:revenue!==null&&rooms>0?finite(revenue/(rooms*days)):null,
  };
}
export function economics(ops:Operations,days:number){
  const {revenue,adr}=metrics(ops,days);
  const fixed=nonnegative(ops.fixedMonthly)?ops.fixedMonthly*days/30:null;
  const contribution=revenue===null||!nonnegative(ops.roomCost)?null:finite(revenue-ops.sold*days*ops.roomCost);
  const result=contribution===null||fixed===null?null:finite(contribution-fixed);
  const margin=adr!==null&&nonnegative(ops.roomCost)?round(adr-ops.roomCost):null;
  const breakEven=margin!==null&&margin>0&&fixed!==null?finite(Math.ceil(fixed/margin-1e-9)):null;
  return {contribution,result,breakEven};
}
export function ingredients(ops:Operations,portions:number) {
  if(!count(portions)||!portions||!count(ops.batchPortions)||!ops.batchPortions||!nonnegative(ops.batchKg)||
    !ops.batchKg||!nonnegative(ops.stock)||!nonnegative(ops.kgCost))return null;
  const perGuest=ops.batchKg/ops.batchPortions,need=perGuest*portions;
  if(!Number.isFinite(need*ops.kgCost))return null;
  return {perGuest:round(perGuest),costPerGuest:round(perGuest*ops.kgCost),need:round(need),remaining:round(ops.stock-need)};
}
function compute(ops:Operations,kind:Change['kind'],value:number){
  if(!nonnegative(value)||value>1_000_000||!count(ops.version)||ops.version>=Number.MAX_SAFE_INTEGER)throw new RangeError('Giá trị hoặc phiên bản không hợp lệ.');
  const next={...ops,version:ops.version+1};
  let title:string,preview:string;
  switch(kind) {
    case 'discount':
    case 'rate': {
      if(kind==='discount'&&value>70)throw new RangeError('Vui lòng chọn mức giảm từ 0 đến 70%.');
      if(kind==='rate'&&(value<.001||value>1_000))throw new RangeError('Kiểm tra lại giá phòng theo triệu đồng mỗi đêm.');
      next[kind]=value;
      const after=metrics(next,1),before=metrics(ops,1);
      const result=economics(next,1).result;
      if(after.revpar===null||before.revpar===null||after.adr===null||result===null)throw new RangeError('Cần quỹ phòng, lượng bán và chi phí hợp lệ để xem tác động.');
      title=kind==='discount'?'Giảm giá phòng '+fmt(value)+'%':'Đặt giá niêm yết '+fmt(value)+' triệu ₫/đêm';
      preview='Giữ '+ops.sold+'/'+ops.rooms+' phòng bán mỗi ngày, ADR '+fmt(after.adr)+', RevPAR '+fmt(before.revpar)+' → '+fmt(after.revpar)+', kết quả sau biến phí và định phí '+fmt(result)+' triệu ₫/ngày. Chưa trừ hoa hồng và thuế.';
      break;
    }
    case 'budget':
      if(!nonnegative(ops.spent)||!nonnegative(ops.budget)||value<ops.spent)throw new RangeError('Trần mới phải đủ phần đã chi.');
      next.budget=value;
      title='Điều chỉnh trần ngân sách';
      preview=fmt(ops.budget)+' → '+fmt(value)+' triệu ₫. Còn '+fmt(value-ops.spent)+' triệu ₫ sau chi.';
      break;
    case 'purchase':
    case 'staff': {
      if(value<=0||kind==='staff'&&(!count(value)||!count(ops.staff)||!count(ops.requiredStaff)||value>ops.requiredStaff-ops.staff))
        throw new RangeError('Nhập số lượng dương, số ca nguyên trong phạm vi còn thiếu.');
      const cost=kind==='staff'?ops.hourlyWage*8:ops.kgCost;
      if(!nonnegative(cost)||!cost||!nonnegative(ops.budget)||!nonnegative(ops.spent)||!nonnegative(ops.stock))throw new RangeError('Chưa đủ đơn giá, định mức hoặc số dư.');
      const expense=round(value*cost);
      next.spent=round(ops.spent+expense);
      if(!expense||next.spent>ops.budget)throw new RangeError('Kiểm tra chi phí và hạn mức còn lại trước khi lập đề nghị.');
      if(kind==='purchase') {
        next.stock=round(ops.stock+value);
        title='Nhập thêm '+fmt(value)+' kg nguyên liệu';
        preview='Tồn dự kiến '+fmt(next.stock)+' kg.';
      }else{
        next.staff=ops.staff+value;
        title='Bổ sung '+value+' ca làm việc';
        preview='Mỗi ca 8 giờ. Đủ '+next.staff+'/'+ops.requiredStaff+' ca.';
      }
      preview+=' Chi thêm '+fmt(expense)+' triệu ₫, còn '+fmt(ops.budget-next.spent)+' triệu ₫.';
      break;
    }
    default:throw new RangeError('Tác vụ ngoài phạm vi.');
  }
  return {next,change:{kind,title,preview,value,version:ops.version}};
}
export const previewChange=(ops:Operations,kind:Change['kind'],value:number):Change=>compute(ops,kind,value).change;
export const discountPreview=(ops:Operations,percent:number)=>previewChange(ops,'discount',percent);
export function applyChange(ops:Operations,proposal:Change):Operations{
  if(proposal.version!==ops.version)throw new RangeError('Dữ liệu đã thay đổi. Hãy lập lại đề xuất.');
  const {next,change}=compute(ops,proposal.kind,proposal.value);
  if(proposal.title!==change.title||proposal.preview!==change.preview)throw new RangeError('Cần xem lại tác động trước khi duyệt.');
  return next;
}
