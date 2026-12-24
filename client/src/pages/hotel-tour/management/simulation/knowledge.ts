import { newOperations, operationsOptions } from '../../operationsScenarios';
import { agent } from './registry';
import { scenarios } from './scenarios';

// Keep the two pre-existing SC namespaces distinct. These entries describe training data only.
export const normalize=(input:string)=>input.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim();

const definitions:Record<string,[string[],string]>={
  SC01:[['ADR','RevPAR','công suất','hòa vốn','lãi góp','định phí','biến phí'],
    'ADR = doanh thu phòng / đêm bán. RevPAR = doanh thu phòng / đêm khả dụng. Công suất = đêm bán / đêm khả dụng × 100%. Hòa vốn = định phí / (giá − biến phí đơn vị), cần biên dương.'],
  SC02:[['buồng phòng','nghiệm thu','thất lạc'],'Tỷ lệ nghiệm thu = số đạt / số đã kiểm × 100%.'],
  SC03:[['OTA','đặt vượt','overbooking','hoa hồng'],'Hoa hồng = doanh thu phòng qua OTA × tỷ lệ hoa hồng.'],
  SC04:[['nhân sự','phân ca','HR'],'Thiếu ca = max(0, số cần − số bố trí) + ca trùng.'],
  SC05:[['tồn kho','hao hụt','giá vốn','nguyên liệu'],'Chênh lệch kho = thực đếm − (đầu kỳ + nhập − xuất).'],
  SC06:[['đối thủ','dự báo nhu cầu'],'Ước lượng lượt mua = lượt quan tâm × tỷ lệ chuyển đổi.'],
  SC07:[['marketing','rooftop','bar'],'Chi phí thu hút = chi quảng bá / số lượt chuyển đổi.'],
  SC08:[['hồ bơi','cứu hộ'],'Chỗ trống = sức chứa − khách đã giữ chỗ, dừng nhận nếu thiếu cứu hộ.'],
  SC09:[['truyền thông','phản hồi tiêu cực'],'Tỷ lệ tiêu cực = số tiêu cực / tổng phản hồi.'],
  SC10:[['F&B','bếp trưởng','định lượng','tiệc cưới'],'Cần dùng = kg mỗi mẻ / số suất mỗi mẻ × số suất cần. Giá vốn mỗi suất = kg mỗi suất × đơn giá.'],
  SC11:[['điện nước','năng lượng'],'Tiêu hao = điện tiêu thụ / đêm phòng bán.'],
  SC12:[['đào tạo','tuyển dụng','lương'],'Chi phí ước tính = giờ công × đơn giá, đối soát mọi giờ thiếu.'],
  SC13:[['tài chính','dòng tiền','đầu tư'],'Tiền cuối kỳ = tiền đầu kỳ + thu − chi.'],
  SC14:[['hiệu suất','KPI'],'Độ lệch KPI = điểm đạt − mục tiêu cùng kỳ.'],
  SC15:[['năm','ngân sách'],'Dư ngân sách = hạn mức − tổng đã chi.'],
};
export const knowledgeBase=scenarios.map(s=>{
  const [terms,formula]=definitions[s.id];
  return {
    id:s.id,version:1,topic:s.name[0],departments:[...new Set(s.agents.map(id=>agent(id)!.department[0]))],
    terms,formula,unit:s.metric[0],period:s.period[0],assumptions:s.issue[0],initial:s.value,goal:s.goal,
    options:s.options.map(option=>option.name[0]),
  };
});
const procedures=operationsOptions.map(option=>{
  const scenario=newOperations('staff','receptionist',option.id).scenario;
  return {id:'SOP'+scenario.id.slice(2),topic:scenario.title,steps:scenario.steps.map(step=>step.task)};
});
export function lookup(input:string){
  const query=normalize(input);
  const id=query.match(/\b(sc|sop)\s*(\d{1,2})\b/);
  const sourceId=id?id[1].toUpperCase()+id[2].padStart(2,'0'):undefined;
  if(id?.[1]==='sop'||/\b(sop|quy trinh)\b/.test(query)){
    const entry=procedures.find(item=>id?item.id===sourceId:query.includes(normalize(item.topic)));
    if(entry)return {source:entry.id+' · SOP nhân viên',text:entry.topic+' · '+entry.steps.join(' → ')};
    return {source:'SOP nhân viên',text:'Chọn quy trình theo mã '+procedures.map(p=>p.id+' '+p.topic).join(', ')+'.'};
  }
  if(!id&&!/\b(tham khao|kien thuc|cong thuc|kich ban|tinh huong|cach tinh)\b/.test(query))return;
  const entry=knowledgeBase.find(item=>id?item.id===sourceId:item.terms.some(term=>(' '+query+' ').includes(' '+normalize(term)+' ')));
  if(!entry)return {source:'Kho tham khảo',text:'Cần mã tình huống từ SC01 đến SC15 hoặc chủ đề cụ thể.'};
  return {source:entry.id+' · v'+entry.version+' · tham khảo, tách khỏi phiên',text:
    entry.topic+' · '+entry.period+'. '+entry.assumptions+' '+entry.formula+' '+entry.unit+' '+entry.initial+' → '+entry.goal+'. '+entry.options.join(' / ')+'.'};
}
