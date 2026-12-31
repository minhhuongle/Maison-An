import type {Book,Stay} from './ledger';
import {progress,type Order} from '../roomCalls';

// All prices, thresholds and credits are local to one visitor's simulation.
export const rewards={
 arrival:120,departure:60,sale:20,meal:25,clean:10,
 tiers:[{at:0,label:'Thành viên'},{at:100,label:'Bạc'},{at:250,label:'Vàng'},{at:500,label:'Kim cương'}],
 room:[{cost:40,pct:10},{cost:80,pct:20},{cost:120,pct:30}],
 perks:{tea:{cost:25,label:'Trà chiều tại phòng'},pool:{cost:30,label:'Hồ bơi'},wellness:{cost:45,label:'Gym & Spa'}},
} as const;
export type Perk=keyof typeof rewards.perks;
export type Benefit=Perk|'room';
export const perkIds=Object.keys(rewards.perks) as Perk[];
export type Claim={at:number;perk:Benefit;cost:number;discount?:number;nights?:number};
export type Request1807={at:number;id:string;room:string;order:Order};
export const deliveryMinutes=6,cycleMinutes=9;
export function deliveryAt(stay:Stay,at:number){
 const orders=(stay.calls??[]).filter(c=>c.at<=at&&c.room===stay.room);
 const job=orders.at(-1);
 const last=orders.filter(c=>at>=c.at+deliveryMinutes).at(-1);
 return {job,phase:job?progress((at-job.at)*2):4,tray:last?.order.kind==='meal'?last.order:undefined};
}
export function wallet(b:Book,owner:string,current?:Stay,at=b.now){
 const stays=b.folios.filter(f=>f.owner===owner);
 const mine=new Set(stays.map(f=>f.id));
 const seen=new Set<string>();
 let earned=0,spent=0;
 const credit=(key:string,value:number)=>{
  if(!seen.has(key)){seen.add(key);earned+=value;}
 };
 for(const [id,reward] of Object.entries(b.tourCredits??{})){
  if(reward.owner===owner&&reward.at<=at)credit('tour:'+id,reward.points);
 }
 for(const r of b.rows){
  if(r.at>at||!mine.has(r.folio))continue;
  if(r.kind==='arrival'||r.kind==='departure')credit(r.kind+r.folio,rewards[r.kind]);
  if(r.kind==='sale'&&r.amount>0)credit('sale:'+(r.ref??r.id),rewards.sale);
 }
 for(const f of stays){
  if(f.state!=='expired'&&f.state!=='cancelled')for(const c of f.claims??[])if(c.at<=at)spent+=c.cost;
  for(const call of f.calls??[]){
   if(call.at+deliveryMinutes>at||call.order.kind==='meal'&&call.order.tea)continue;
   credit('1807:'+f.id+':'+call.id,rewards[call.order.kind]);
  }
 }
 const stay=current?.owner===owner&&!['cancelled','expired'].includes(current.state)?current:undefined;
 const claims=(stay?.claims??[]).filter(c=>c.at<=at);
 const has=(perk:Benefit)=>claims.some(c=>c.perk===perk);
 const used=(item:string)=>b.rows.some(r=>r.folio===stay?.id&&r.at<=at&&r.kind==='sale'&&r.item===item&&r.status==='Đặc quyền');
 const tea=(stay?.calls??[]).find(c=>c.at<=at&&c.order.kind==='meal'&&c.order.tea);
 return {points:earned-spent,earned,tier:rewards.tiers.filter(t=>earned>=t.at).at(-1)!.label,has,
  discount:claims.find(c=>c.perk==='room')?.discount??0,
  freeAfternoonTea:has('tea')&&!tea,teaInTransit:!!tea&&at<tea.at+deliveryMinutes,
  pool:has('pool')&&!used('pool'),gym:has('wellness')&&!used('gym'),spa:has('wellness')&&!used('spa')};
}
export type Wallet=ReturnType<typeof wallet>;
export function freeService(b:Book,f:Stay,item:string){
 if(f.ticket||!f.claims?.length||!(item==='pool'||item==='gym'||item==='spa'))return false;
 return wallet(b,f.owner,f)[item];
}
export function discountFor(f:Stay,pct:number){
 return Math.round((f.out-f.in)*f.rate*pct/100);
}
