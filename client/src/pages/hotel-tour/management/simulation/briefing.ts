import { agent } from './registry';
import { capacity, forecast, previousPeriod, type RevenuePlan } from './revenue';
import { say, type AgentId, type Language } from './scenarios';
import type { Simulation, SimEvent } from './session';
import type { Slide } from '../presentation';

export function presentReport(sim:Simulation,lang:Language,event?:SimEvent):Slide {
  const scenario=sim.scenario, report=event?.payload.report, processed=sim.report(lang), state=sim.state;
  const t=(vi:string,en:string)=>say([vi,en],lang);
  const format=new Intl.NumberFormat(lang==='vi'?'vi-VN':'en-GB',{maximumFractionDigits:2});
  const row=(label:string,value:number)=>({label,value});
  const previous=state.scenarioId==='SC01'&&!state.approvals.length&&(!report||report.id==='A67'||report.id==='A69');
  const result=state.scenarioId==='SC01'?forecast(state.choice as RevenuePlan,state.draft):undefined;
  const rows=report?.id==='A65'||report?.id==='A47'||report?.id==='A70'
    ? Object.entries(capacity(state.draft)).map(([key,value])=>row(({tea:'Tea',pool:'Pool',rooms:'Rooms',shifts:'Shift',limit:t('Giới hạn','Limit')})[key]??key,value))
    : result?[row(t('Doanh thu','Revenue'),state.day?sim.totals.revenue:previous?previousPeriod.revenue:result.revenue),
      row(t('Công suất (%)','Occupancy (%)'),state.day?sim.totals.occupancy:previous?previousPeriod.occupancy:result.occupancy),
      row('CSAT',sim.totals.csat || state.facts.rating),row(t('Lãi góp','Contribution'),state.day?sim.totals.contribution:result.contribution),
      row(t('Chiến dịch','Spend'),state.day?sim.totals.spend:result.spend)]
      : [row(t('Đầu kỳ','Opening'),processed.initial),row(t('Kết quả','Result'),processed.result),row(t('Mục tiêu','Target'),processed.target),row('CSAT',sim.totals.csat||state.facts.rating)];
  return {title:report?say(report.recommendation,lang):say(scenario.name,lang),
    value:report&&report.value!==null?format.format(report.value)+' '+say(report.unit,lang):
      previous ? format.format(previousPeriod.revenue)+' '+t('triệu ₫ · kỳ vừa qua','VND m · prior period') : say(sim.option.name,lang),
    period:(state.day ? t('Dữ liệu ngày ','Data through day ')+state.day+' / 14' : say(scenario.period,lang))+' · '+say(sim.option.name,lang),
    presenter:report? say(agent(report.id)!.name,lang):'Lumi',source:t('KỊCH BẢN · '+scenario.id,'SCENARIO · '+scenario.id),
    unit:result?t('Triệu ₫ / % / điểm','VND m / % / points'):say(scenario.metric,lang), rows:rows.slice(0,6)};
}

export function questionAgent(input:string, fallback:AgentId):AgentId {
  if(/hòa vốn|hoà vốn|break.even|lãi góp|contribution/.test(input))return 'A07';
  if(/cứu hộ|lifeguard|hồ bơi|pool/.test(input))return 'A65';
  if(/gói|bundle|suất trà|tea/.test(input))return 'A47';
  if(/giá|price|discount|cuối tuần|weekend/.test(input))return 'A14';
  if(/nguồn|source|kỳ trước|last period/.test(input))return 'A69';
  if(/phân ca|ca trực|shift/.test(input))return 'A27';
  return fallback;
}
