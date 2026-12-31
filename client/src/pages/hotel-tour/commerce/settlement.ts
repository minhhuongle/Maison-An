import {allocate,balance,day,fmt,hh,iso,money,post,revenue,rooms,sum,type Book,type Row} from './ledger';

export type Handover={profile:string;tasks:string[][];meetings:string[];signals:string[]};
export type Cut={id:string;scope:string;name:string;at:number;version:number;source:string[];last:number;
 book:Book;work:Handover;previous?:Totals;reason?:string;original?:string};
export const cutId=(b:Book,at:number,version=1)=>[b.id,iso(day(at)),hh(at).replace(':',''),'v'+String(version).padStart(2,'0')].join('_');
export function freeze(b:Book,work:Handover,previous?:Totals,version=1,reason?:string):Cut{
 const id=cutId(b,b.now,version);
 return {id,scope:b.id,name:'Maison_An_Aurelia_Grand_Saigon_'+id.split('_').slice(-3).join('_')+'.docx',at:b.now,
  source:b.rows.map(r=>r.id),last:b.seq,book:structuredClone(b),work,version,previous,reason,original:version>1?cutId(b,b.now):undefined};
}
export function advanceBook(b:Book,to:number,cut:(at:number)=>void){
 if(to<b.now)return;
 for(let d=day(b.now);d<=day(to);d++){
  for(const minute of [820,1020,1439]){
   const at=d*1440+minute;
   if(at<=b.now||at>to)continue;
   b.now=at;expire(b);
   for(const f of b.folios){
    if(f.state!=='in'||d>=f.out)continue;
    if(minute===820&&f.room==='405'&&day(f.segments[0].from)+1===d&&!f.incident)
     f.incident={id:post(b,f,'ac-'+f.id,'event','Điều hòa 405 · chờ quyết định',0,{by:'A61'})};
    if(minute===1439&&!b.rows.some(r=>r.folio===f.id&&r.kind==='night'&&r.day===d)){
     const offset=d-f.in;
     // Distribute integer discounts without losing the rounding remainder.
     const nights=f.claims?.find(c=>c.perk==='room')?.nights??(f.out-f.in);
     const rate=offset>=nights?f.rate:f.rate-Math.round(f.off*(offset+1)/nights)+Math.round(f.off*offset/nights);
     post(b,f,'night-'+f.stay+'-'+d,'night','Đêm '+iso(d),rate,{dept:'room',by:'A07',status:'Ghi phòng'});
    }
   }
   if(minute!==820)cut(at);
  }
 }
 b.now=to;expire(b);
}
function expire(b:Book){
 for(const f of b.folios){
  const p=f.payment;
  if(p&&!p.unknown&&(p.until<=b.now||f.state==='hold'&&f.until<=b.now)){
   post(b,f,'expire-'+p.id,'event','Giao dịch hết hạn',0,{ref:p.id,status:'Hết hạn'});delete f.payment;
  }
  if(f.state==='hold'&&b.now>=f.until&&!f.payment){
   f.state='expired';post(b,f,'expire-'+f.id,'event','Hết hạn giữ chỗ');
  }
 }
}
import {estateAt,executiveReceipts} from '../estate';
export function totals(b:Book,at=b.now){
 const extra=estateAt(b.id.replace(/^AGS:/,''),at);
 const d=day(at),all=b.rows.filter(r=>r.at<=at),rows=all.filter(r=>r.day===d);
 const split=(list:Row[])=>{
  const by=new Map<string,number>();
  for(const r of list)by.set(r.folio,(by.get(r.folio)??0)+(revenue(r)?r.amount:money(r)?-r.amount:0));
  let debt=0,credit=0;
  for(const v of by.values()){debt+=Math.max(0,v);credit+=Math.max(0,-v);}
  return {debt,credit,net:debt-credit};
 };
 const opening=split(all.filter(r=>r.day<d)),closing=split(all);
 const paid=rows.filter(money),sales=rows.filter(revenue),income=sum(sales)+extra.total,received=sum(paid)+extra.total;
 const room=sum(sales.filter(r=>r.dept==='room')),sold=sales.filter(r=>r.kind==='night').length;
 const excluded=new Set<string>();
 for(const r of all){
  if(r.kind==='event'&&r.label.includes('thu thẻ 405'))excluded.add('405');
  if(r.label==='Đạt nghiệm thu')excluded.delete(r.room);
 }
 const available=rooms.length-excluded.size;
 const used=allocate(all).filter(x=>x.deposit&&day(x.at)===d).reduce((v,x)=>v+x.amount,0);
 const issues=all.filter((r,i)=>r.seq!==i+1||!Number.isSafeInteger(r.amount)||!b.folios.some(f=>f.id===r.folio)||
  (['discount','refund'].includes(r.kind)&&!all.some(p=>p.id===r.ref&&p.folio===r.folio))).map(r=>r.id);
 const variance=opening.net+income-received-closing.net;
 return {extra:executiveReceipts(extra),opening,closing,rows,room,sold,available,income,received,issues,variance,used,occupancy:available?fmt(Math.round(10000*sold/available)/100)+'%':'—',
  adr:sold?fmt(Math.round(room/sold)):'—',revpar:available?fmt(Math.round(room/available)):'—',
  paid:sum(paid.filter(r=>r.amount>0))+extra.total,refund:-sum(paid.filter(r=>r.amount<0)),deposit:sum(rows.filter(r=>r.kind==='deposit')),
  cost:sum(rows.filter(r=>r.kind==='gift')),discount:-sum(rows.filter(r=>r.kind==='discount')),
  services:income-room,tea:sum(sales.filter(r=>r.dept==='tea')),bar:sum(sales.filter(r=>r.dept==='bar')),
  mini:sum(sales.filter(r=>r.dept==='mini')),pool:sum(sales.filter(r=>r.dept==='pool')),other:sum(sales.filter(r=>r.dept==='other'))+extra.total,
  arrivals:rows.filter(r=>r.kind==='arrival').length,departures:rows.filter(r=>r.kind==='departure').length,
  open:b.folios.filter(f=>balance(b,f)!==0||f.dispute||f.payment||f.order).length};
}
export type Totals=ReturnType<typeof totals>;
export function indicators(t:Totals):[string,number][]{
 return [['Dư thuần đầu kỳ',t.opening.net],['Doanh thu phòng',t.room],['Dịch vụ',t.services],['Trong đó · Tiệc cưới',t.extra?.banquet??0],['Đền bù hợp đồng',t.extra?.penalty??0],['Đỗ xe',t.extra?.parking??0],['Tổng doanh thu',t.income],
 ['Tổng thu',t.paid],['Cọc và trả trước mới',t.deposit],['Ứng đã phân bổ',t.used],['Hoàn tiền',t.refund],['Thu ròng',t.received],
 ['Khách còn nợ',t.closing.debt],['Khách ứng dư',t.closing.credit],['Chi phí hỗ trợ',t.cost],['Dư thuần cuối',t.closing.net],['Sai lệch',t.variance]];
}
