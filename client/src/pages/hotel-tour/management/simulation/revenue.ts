export interface RevenueInputs {
  rooms: number; base: number; rate: number; roomCost: number; discount: number; discountDays: number; promoRooms: number;
  bundles: number; bundleRate: number; serviceCost: number; bundleSpend: number; tea: number; outsideTea: number;
  pool: number; outsidePool: number; lifeguard: boolean; shifts: number; marketingRooms: number; marketingSpend: number; overlap: number;
}
export type RevenuePlan = 'baseline' | 'discount' | 'bundle' | 'marketing' | 'combined' | 'tea' | 'custom';
export const previousPeriod = { revenue:820, target:1000, occupancy:61, previousOccupancy:78, directChange:-24, days:14 };
export const revenueDefaults: RevenueInputs = {
  rooms:40, base:24, rate:2, roomCost:.5, discount:.15, discountDays:14, promoRooms:28, bundles:8, bundleRate:2.3,
  serviceCost:.2, bundleSpend:25, tea:60, outsideTea:20, pool:40, outsidePool:16, lifeguard:true, shifts:20,
  marketingRooms:3, marketingSpend:35, overlap:1,
};
export function validRevenue(input:RevenueInputs) {
  return Object.keys(revenueDefaults).every(name => {
    const key=name as keyof RevenueInputs,value=input[key];
    return key==='lifeguard' ? typeof value==='boolean' : typeof value==='number' && Number.isFinite(value) &&
      value>=0 && value<=1_000 && (!['rooms','base','discountDays','promoRooms','bundles','tea','outsideTea','pool','outsidePool','shifts','marketingRooms','overlap'].includes(key) || Number.isInteger(value));
  }) && input.rooms>0 && input.base<=input.rooms && input.discount<=.70 && input.discountDays<=14 && input.rate>input.roomCost &&
    input.bundleRate>=input.rate && input.overlap<=input.marketingRooms && input.outsideTea<=input.tea && input.outsidePool<=input.pool;
}
export const isBundle = (plan: RevenuePlan) => ['bundle','combined','tea','custom'].includes(plan);
export function capacity(input:RevenueInputs, teaOnly=false) {
  const tea=Math.max(0,Math.floor((input.tea-input.outsideTea)/2));
  const pool=input.lifeguard ? Math.max(0,Math.floor((input.pool-input.outsidePool)/2)) : 0;
  return {tea,pool,rooms:input.rooms-input.base,shifts:input.shifts,limit:Math.max(0,Math.min(input.rooms-input.base,tea,teaOnly?Infinity:pool,input.shifts))};
}
export interface DayResult {
  day:number; nights:number; rooms:number; bundles:number; roomRevenue:number; revenue:number; contribution:number; spend:number;
  capacity:number; workload:number; csat:number; result:number;
}
export const round = (n:number) => +n.toFixed(4);
export function revenueDay(plan:RevenuePlan, input:RevenueInputs, day:number, paid:readonly string[]=[]): DayResult {
  const teaOnly=plan==='tea', limits=capacity(input,teaOnly);
  const weekday=(day-1)%7, weekdayNumber=Math.floor((day-1)/7)*5+weekday+1;
  const promo=plan==='discount' && (input.discountDays>10?day<=input.discountDays:weekday<5&&weekdayNumber<=input.discountDays);
  const bundles=isBundle(plan)?Math.min(input.bundles,limits.limit):0;
  const marketed=['marketing','combined'].includes(plan)
    ? Math.min(input.rooms-input.base-bundles,Math.max(0,input.marketingRooms-(plan==='combined' ? Math.min(bundles,input.overlap):0))) : 0;
  const nights=promo?Math.min(input.rooms,input.promoRooms):input.base+bundles+marketed;
  const roomRate=promo?input.rate*(1-input.discount):input.rate;
  const roomRevenue=round(nights*roomRate);
  const revenue=round(roomRevenue+bundles*(input.bundleRate-input.rate));
  const spend=(bundles&&!paid.includes('bundle')?input.bundleSpend:0) +
    (['marketing','combined'].includes(plan)&&!paid.includes('marketing')?input.marketingSpend:0);
  const workload=round((nights/input.rooms)*80+bundles/Math.max(1,input.shifts)*30);
  return {day,nights,rooms:input.rooms,bundles,roomRevenue,revenue,contribution:round(revenue-nights*input.roomCost-bundles*input.serviceCost-spend),
    spend,capacity:limits.limit,workload,csat:round(Math.max(1,Math.min(5,4.68-bundles*.012-Math.max(0,workload-95)*.018))),result: revenue};
}
export function totalDays(days:readonly DayResult[]) {
  const sum=(field:keyof DayResult)=>round(days.reduce((s,d)=>s+d[field],0));
  const nights=sum('nights'), rooms=sum('rooms'), roomRevenue=sum('roomRevenue');
  return {nights,rooms,roomRevenue,revenue:sum('revenue'),contribution:sum('contribution'),spend:sum('spend'),
    occupancy:rooms?round(nights/rooms*100):0,adr:nights?round(roomRevenue/nights):0,revpar:rooms?round(roomRevenue/rooms):0,
    csat:days.length?round(sum('csat')/days.length):0,workload:days.length?round(sum('workload')/days.length):0,result:sum('result')};
}
export function forecast(plan:RevenuePlan, input:RevenueInputs, from=1, paid:readonly string[]=[]) {
  const days:DayResult[]=[], used=new Set(paid);
  for(let day=from;day<=14;day++) {
    const line=revenueDay(plan,input,day,[...used]); days.push(line);
    if(line.bundles>0) used.add('bundle');
    if(plan==='marketing'||plan==='combined') used.add('marketing');
  }
  return totalDays(days);
}
export function breakEvenNights(input:RevenueInputs) {
  const margin=input.rate*(1-input.discount)-input.roomCost;
  return margin>0 ? Math.ceil((input.rate-input.roomCost)*input.base*14/margin-1e-8) : undefined;
}
