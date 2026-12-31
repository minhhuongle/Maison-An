const minuteOfDay=(minute:number)=>((minute%1440)+1440)%1440;

export function isRfOpen(minute:number){
  const t=minuteOfDay(minute);
  return t>=540||t<120;
}

export function hotelShift(minute:number){
  const t=minuteOfDay(minute);
  return t>=540&&t<1080?'office':isRfOpen(t)?'evening':'standby';
}
