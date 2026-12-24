import type {Operations} from './operations';
import {normalize} from './knowledge';

// Local civil minutes since 1970-01-01, offset +07 already included. Days use half-open bounds.
export const DAY=1440, M=1_000_000;
export const today=(minute:number)=>Math.floor(minute/DAY);
const civil=(day:number)=>new Date(day*DAY*60000);
export const dayOf=(year:number,month:number,date=1)=>Date.UTC(year,month,date)/86400000;
export const iso=(day:number)=>civil(day).toISOString().slice(0,10);
export const when=(minute:number)=>new Date(minute*60000).toISOString().slice(0,16).replace('T',' ');
export const number=(n:number|null)=>n==null||!Number.isFinite(n)?'—':n.toLocaleString('vi-VN',{maximumFractionDigits:2});
export const vnd=(n:number)=>number(n)+' ₫';
export const million=(n:number)=>number(n/M)+' triệu ₫';
export const ratioOf=(n:number,d:number)=>d>0? n/d : null;
export const roi=(incrementalContribution:number,expense:number)=>ratioOf(incrementalContribution-expense,expense);
export const periods=['Hôm nay','Hôm qua','Tuần này','Tuần trước','Tháng này','Tháng trước','Quý này','Quý trước','Năm nay','Năm trước','30 ngày qua'];
export interface Interval {start:number;end:number;label:string}
export function period(now:number,query:string):Interval{
  const q=normalize(query),d=today(now),date=civil(d),m=date.getUTCMonth(),y=date.getUTCFullYear();
  const last=/\b(truoc|vua roi|da qua|gan nhat|last|previous)\b/.test(q);
  const week=d-(date.getUTCDay()+6)%7;
  const year=q.match(/\b(20\d\d)\b/);
  const yr=year?Number(year[1]):y;
  const span=q.match(/\b(\d+) ngay\b/);
  if(span){
    const count=Number(span[1]);
    if(count<=0||count>3660)return {start:d,end:d,label:'Cần chọn từ 1 đến 3.660 ngày'};
    return {start:d-count,end:d,label:count+' ngày qua'};
  }
  if(q.includes('hom nay'))return {start:d,end:d+1,label:periods[0]};
  if(q.includes('hom qua'))return {start:d-1,end:d,label:periods[1]};
  if(/\b(tuan|week)\b/.test(q))return {start:week-(last?7:0),end:last?week:d,label:periods[last?3:2]};
  for(const [regex,size,index] of [[/\b(?:thang|month)\b(?: (\d+))?/,1,4],[/\b(?:quy|quarter)\b(?: (\d+))?/,3,6],[/\b(?:nam|year)\b/,12,8]] as const){
    const hit=q.match(regex);
    if(!hit)continue;
    const explicit=hit[1]!==undefined;
    const unit=explicit?+hit[1]-1:Math.floor(m/size)-(last?1:0);
    if(explicit&&(unit<0||unit>=12/size))return {start:d,end:d,label:'Kỳ không hợp lệ'};
    const start=dayOf(yr,unit*size);
    return {start,end:explicit||year||last?dayOf(yr,(unit+1)*size):d,label:explicit||year?hit[0]+' · '+yr:periods[index+(last?1:0)]};
  }
  return {start:d-7,end:d,label:'7 ngày qua'};
}
export function previousPeriod(p:Interval):Interval{
  const date=civil(p.start),m=date.getUTCMonth(),y=date.getUTCFullYear();
  // Closed calendar periods have varying lengths. A partial period compares equal elapsed days.
  if(date.getUTCDate()===1)for(const months of [1,3,12]){
    if(p.end===dayOf(y,m+months))return {start:dayOf(y,m-months),end:p.start,label:'Kỳ liền trước'};
  }
  return {start:2*p.start-p.end,end:p.start,label:'Kỳ liền trước'};
}
export function random(seed:number,day:number,stream:number){
  let x=Math.imul(seed^day,0x45d9f3b)^Math.imul(stream+1,0x7feb352d);
  x=Math.imul(x^(x>>>16),0x45d9f3b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
export interface Service {
  tea:number;external:number;pool:number;rooms:number;staff:number;lifeguard:boolean
}
export function capacity(s:Service){
  if(![s.tea,s.external,s.pool,s.rooms,s.staff].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('Sức chứa phải là số nguyên không âm.');
  const teaOnly=Math.max(0,Math.min(s.rooms,s.staff*4,Math.floor((s.tea-s.external)/2)));
  return {teaOnly,pool:s.lifeguard?Math.min(teaOnly,Math.floor(s.pool/2)):0};
}
export interface Daily {
  day:number;available:number;sold:number;room:number;fb:number;tea:number;
  repairs:number;cancelled:number;refund:number;fees:number;external:number;stock:number;
  staff:number;hours:number;wages:number;costs:number;campaign:number;complaints:number;
  replies:number;positive:number;contribution:number;profit:number;event:string;
  extraNights:number;incremental:number;
}
export interface Effects {
  spend?:number;leads?:number;incidents?:number;lostLeads?:number;costFactor?:number;
  banquet?:number;savings?:number;health?:number;packages?:number;outside?:number;
}
export function observe(ops:Operations,seed:number,day:number,extra:Effects={}):Daily{
  const draw=(n:number)=>random(seed,day,n),date=civil(day),weekday=date.getUTCDay();
  const weekend=weekday===5||weekday===6;
  const season=Math.cos((date.getUTCMonth()-1)*Math.PI/6);
  const festival=draw(0)<.065;
  const repairs=Math.min(ops.rooms,Math.floor(draw(1)*3)),available=ops.rooms-repairs;
  const demand=ops.sold+(weekend?5:0)+season*3+(festival?7:0)+(draw(2)-.5)*10;
  const requested=Math.max(0,Math.round(demand*(1+ops.discount/200)));
  const cancelled=Math.floor(requested*draw(3)*.13);
  const base=Math.max(0,Math.min(available,requested-cancelled-(extra.lostLeads??0)));
  const extraNights=Math.min(available-base,extra.leads??0),sold=base+extraNights;
  const price=Math.round(ops.rate*M*(1-ops.discount/100)*(1+(weekend?.08:0)+.05*season));
  const refund=draw(4)<.16&&sold?Math.round(.3*price):0;
  const room=sold*price-refund;
  const fees=Math.round(room*(.2+.45*draw(5))*ops.commission/100);
  const external=extra.outside??Math.floor(draw(6)*22);
  // Complimentary package portions generate cost, never a second sale.
  const tea=(external+Math.round(base*draw(7)*.48))*340000;
  const fb=Math.round((sold*(.7+draw(8))+(extra.banquet??0))*430000);
  const staff=Math.max(0,ops.staff+Math.floor(draw(9)*4)-1);
  const hours=staff*8+Math.max(0,ops.requiredStaff-staff)*2,wages=Math.round(hours*ops.hourlyWage*M);
  const stock=Math.max(0,Math.round(ops.stock-sold*.5-external*.4));
  const serviceCost=Math.round((tea+fb)*.32*(extra.costFactor??1)+(extra.packages??0)*2*115000);
  const variable=Math.round(ops.roomCost*M*sold)+serviceCost+fees;
  const costs=Math.round(variable+ops.fixedMonthly*M/30-(extra.savings??0));
  const campaign=extra.spend??0;
  const complaints=Math.max(0,Math.floor(draw(10)*3)+(extra.incidents??0)-(extra.health??0));
  const replies=Math.round(sold*draw(11)*.55);
  const positive=Math.max(0,replies-complaints);
  const contribution=room+tea+fb-variable+(extra.savings??0);
  const profit=room+tea+fb-wages-costs-campaign;
  // Counterfactual keeps the same calendar, prices and external incidents. Expense enters ROI once.
  const incremental=extra.leads||extra.banquet||extra.savings||extra.packages?
    contribution-observe(ops,seed,day,{outside:external,costFactor:extra.costFactor,lostLeads:extra.lostLeads}).contribution:0;
  return {day,available,sold,room,fb,tea,repairs,cancelled,refund,fees,external,stock,staff,hours,wages,costs,campaign,
    complaints,replies,positive,contribution,profit,extraNights,incremental,
    event:[weekend?'Cuối tuần':'Ngày thường',festival?'Khách sự kiện':'',season>0?'Cao điểm':'Thấp điểm'].filter(Boolean).join(' · ')};
}
export function aggregate(rows:Daily[],p:Interval,now:number){
  const days=rows.filter(row=>row.day>=p.start&&row.day<p.end&&row.day<today(now));
  const sum=(k:Exclude<keyof Daily,'event'>)=>days.reduce((a,r)=>a+r[k],0);
  const sold=sum('sold'),available=sum('available'),room=sum('room'),fb=sum('fb'),tea=sum('tea');
  const replies=sum('replies'),positive=sum('positive');
  return {days:days.length,coverage:days.length+'/'+(p.end-p.start),available,sold,room,fb,tea,revenue:room+fb+tea,
    occupancy:ratioOf(100*sold,available),adr:ratioOf(room,sold),revpar:ratioOf(room,available),
    csat:ratioOf(100*positive,replies),replies,complaints:sum('complaints'),wages:sum('wages'),fees:sum('fees'),
    profit:sum('profit'),contribution:sum('contribution'),spend:sum('campaign'),cancelled:sum('cancelled'),hours:sum('hours'),
    outside:sum('external'),roi:roi(sum('incremental'),sum('campaign'))};
}
export function description(p:Interval){
  return p.label+' · ['+iso(p.start)+', '+iso(p.end)+')';
}
