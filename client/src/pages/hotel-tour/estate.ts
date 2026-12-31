// Schedule and receipts are derived from an immutable session/day seed. Seeking
// across several hours or reopening the same day never re-posts a charge.
export const seasons=['Xuân','Hạ','Thu','Đông'] as const;
export type Season=typeof seasons[number];
export const gardenPool=[0,23.7] as const;
export const chairOffice=[-8.67,-15.27,8.26,9.42] as const;
export const hallNames=['Mộc Lan','Hải Đường'];
// Stage decks leave a staff passage on either side and a service bay behind.
export const stageDecks=([-5.78,5.78]).map(x=>({x,front:1.54,back:3.79,width:8.68}));
export const tableSites=Array.from({length:40},(_,i)=>{
 const side=i<20?-1:1;
 return {x:side*5.78+[-3.9,-1.98,1.98,3.9][i%4],z:-6.41+Math.floor(i%20/4)*1.79,side};
});
export const parkingFee=(model:string,paint:string,minutes:number)=>
 model==='VF 3'&&paint==='Trắng'?0:Math.round(Math.max(0,minutes)*100000/60);
export function estateAt(session:string,at:number){
 const day=Math.floor(at/1440),minute=at-day*1440;
 let value=day;
 for(const ch of session)value=(Math.imul(value,31)+ch.charCodeAt(0))>>>0;
 const random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296};
 const incidentShift=Math.floor(random()*2);
 const conflict=[540,930][incidentShift]+18+Math.floor(random()*70);
 const weddings=Array.from({length:4},(_,i)=>{
  const shift=Math.floor(i/2),start=[540,930][shift],end=[870,1260][shift];
  const contract=(80+Math.floor(random()*11)*5)*1e6;
  const affected=shift===incidentShift, cancelled=affected&&minute>=conflict+12;
  const status=cancelled?'Hủy hôn':minute<start?'Chuẩn bị':minute>=end?'Kết thúc':
    affected&&minute>=conflict?'Tranh cãi':minute>=end-30?'Thu dọn':'Khai tiệc';
  return {affected,hall:i%2,start,end,contract,status,penalty:cancelled?contract*2:0,
   couple:['An & Bình','Hà & Tuấn','Vy & Khang','Mai & Sơn'][(i+day)%4]};
 });
 const tickets=Array.from({length:24},(_,i)=>{
  const slot=i%3,enter=360+120*Math.floor(i/3)+slot*8,leave=enter+70+Math.floor(random()*42);
  const model=['VF 3','VF 3','Sedan'][slot],paint=['Trắng','Đỏ','Đen'][slot];
  const fee=parkingFee(model,paint,Math.min(leave,minute)-enter);
  return {id:day+'-'+i,slot,model,paint,enter,leave,fee,paid:minute>=leave,parked:minute>=enter&&minute<leave};
 });
 const cars=tickets.filter(t=>t.parked);
 const parking=tickets.reduce((v,t)=>v+(t.paid?t.fee:0),0);
 const penalty=weddings.reduce((v,t)=>v+t.penalty,0);
 const banquet=weddings.reduce((v,t)=>v+(t.status==='Kết thúc'?t.contract:0),0);
 return {minute,conflict,weddings,tickets,cars,parking,penalty,banquet,total:parking+penalty+banquet};
}
export type Estate=ReturnType<typeof estateAt>;
export function executiveReceipts(e:Estate){
 return {parking:e.parking,penalty:e.penalty,banquet:e.banquet};
}
