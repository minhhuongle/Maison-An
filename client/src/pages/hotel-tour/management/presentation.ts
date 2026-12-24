import { agents, numbers } from './agents';
import { baseline, budgetTotal, expectedRemainder, keys, projectDay, summarize, target, type Campaign, type Strategy } from './engine';
import { budgetLabels, pick, type Lang } from './language';

export type Slide = { title:string; period:string; presenter:string; source:string; unit:string; value:string; rows:{label:string; value:number}[] };
export const speakerSlides:Record<string,number> = {'SIM-H0':1,'SIM-H1':2,'SIM-H2':6,'SIM-H3':7,'SIM-H4':7,
  'SIM-H5':5,'SIM-H6':3,'SIM-H7':10,'SIM-H8':8,'SIM-H9':11,'SIM-H10':6,'SIM-H11':4,'SIM-H12':12};
export function makeSlides(campaign:Campaign,draft:Strategy,lang:Lang): Slide[] {
  const {money,number}=numbers(lang);
  const t=(vi:string,en:string)=>pick(lang,[vi,en]);
  const actual=summarize(campaign);
  const projection=expectedRemainder(campaign,draft)+actual.revenue;
  const upcoming=Array.from({length:Math.min(7,30-campaign.day)},(_,i)=>projectDay(campaign,draft,campaign.day+i+1));
  const series=campaign.days.length?campaign.days.slice(-7):upcoming;
  const day=t('Ngày','Day');
  const points=(read:(row:typeof series[number])=>number)=>series.map(row=>({label:day+' '+row.day,value:read(row)}));
  const period=campaign.day ? `SC01 · ${day} 1–${campaign.day}` : t('SC01 · Chu kỳ dự phóng 30 ngày','SC01 · 30-day projection period');
  const source=t('Dữ liệu phiên SC01','SC01 session data');
  const row=(label:string,value:number)=>({label,value});
  const slide=(title:string,agent:number,value:string,unit:string,rows:Slide['rows']):Slide=>({title,period,source,
    presenter:pick(lang,agents[agent].department),value,unit,rows});
  const m=(value:number)=>value/1e6;
  const occupancy=campaign.day?actual.occupancy:60;
  const csat=campaign.day?actual.satisfaction:baseline.satisfaction;
  const workload=series.at(-1)?.workload ?? 0;
  return [
    slide(t('Chương trình họp','Meeting agenda'),12,campaign.invite?.title ?? t('Tăng trưởng doanh thu','Revenue growth'),t('Báo cáo','Reports'),
      [row(t('Đã trình bày','Presented'),campaign.reports.length),row(t('Bộ phận','Departments'),12)]),
    slide(t('Tổng quan điều hành','Executive brief'),0,money(projection),t('Triệu ₫','VND m'),
      [row(t('Cơ sở','Baseline'),m(baseline.revenue)),row(t('Dự phóng','Projected'),m(projection)),row(t('Mục tiêu','Target'),m(target.revenue))]),
    slide(t('Công suất phòng','Room occupancy'),1,number(occupancy)+'%','%',points(item=>item.nights)),
    slide(t('Kết quả doanh thu','Revenue performance'),6,money(campaign.day?actual.revenue:baseline.revenue),t('Triệu ₫','VND m'),
      points(item=>m(item.room+item.food+item.roof+item.other))),
    slide('ADR & RevPAR',11,money(campaign.day?actual.adr:baseline.adr),t('Triệu ₫','VND m'),[
      row('ADR',m(campaign.day?actual.adr:baseline.adr)),row('RevPAR',m(campaign.day?actual.revpar:baseline.revpar)),
    ]),
    slide(t('Hài lòng của khách','Guest satisfaction'),5,number(csat)+' / 5','/ 5',points(item=>item.satisfaction)),
    slide(t('Tải công việc','Employee workload'),10,number(workload)+'%', '%',points(item=>item.workload)),
    slide(t('Doanh thu ẩm thực','Food and beverage'),3,money(series.reduce((sum,item)=>sum+item.food,0)),t('Triệu ₫','VND m'),points(item=>m(item.food))),
    slide(t('Chiến dịch tiếp thị','Marketing campaign'),8,money(draft.budget.marketing*1e6),t('Triệu ₫','VND m'),
      [row(t('Tiếp thị','Marketing'),draft.budget.marketing),row('CRM',draft.budget.crm),row(t('Giữ lại','Reserve'),draft.budget.reserve)]),
    slide(t('Phân bổ ngân sách','Budget allocation'),6,money(budgetTotal(draft.budget)*1e6),t('Triệu ₫','VND m'),
      keys.map(key=>row(pick(lang,budgetLabels[key]),draft.budget[key]))),
    slide(t('Phân tích rủi ro','Risk analysis'),7,t('Sự cố đang mở','Open incidents')+' · '+campaign.incidents.filter(item=>!item.resolved).length,
      t('Phút chờ','Wait in minutes'),points(item=>item.queue)),
    slide(t('Quyết định chiến lược','Strategic decision'),9,campaign.approved?t('Đã phê duyệt','Approved'):t('Chờ phê duyệt','Pending approval'),
      t('Triệu ₫','VND m'),[row(t('Ngân sách','Budget'),budgetTotal(draft.budget)),row(t('Trần','Ceiling'),target.budget)]),
    slide(t('Kết luận cuộc họp','Meeting conclusion'),12,campaign.approved?t('Biên bản đã gửi','Minutes delivered'):t('Đang soạn biên bản','Minutes in progress'),
      t('Triệu ₫','VND m'),[row(t('Mục tiêu','Target'),m(target.revenue)),row(t('Dự phóng','Projected'),m(projection))]),
  ];
}
