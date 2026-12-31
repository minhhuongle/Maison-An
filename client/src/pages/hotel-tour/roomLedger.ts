import {paRooms,roomById} from './pa01';
type State='sold'|'maintenance'|'available';
export type Night=Record<string,{state:State;net:number}>;
export interface Inventory {
  version:1;
  nights:Record<number,Night>;
  entries:{day:number;id:string;old:State;state:State;net:number;actor:'A02'}[];
}
export const dayKey=(minute:number)=>Math.floor(minute/1440);
export function inventory(opening:number):Inventory{
  const night:Night={};
  // Leave inventory available on several floors, including the accessible VIP corner.
  const sold=new Set(['401','402','403','404','405','406','501','502','503','601','602']);
  for(const {roomId} of paRooms){
    night[roomId]={state:sold.has(roomId)?'sold':['604','702'].includes(roomId)?'maintenance':'available',net:sold.has(roomId)?2000000:0};
  }
  return {version:1,nights:{[dayKey(opening)]:night},entries:[]};
}
export function occupancy(stock:Inventory,day:number){
  const night=stock.nights[day]??{};
  let rooms=0,sold=0,net=0;
  for(const {roomId} of paRooms){
    const row=night[roomId];
    if(row?.state==='maintenance')continue;
    rooms++;
    if(row?.state==='sold'){sold++;net+=row.net;}
  }
  return {rooms,sold,net,occupancy:rooms?100*sold/rooms:null,adr:sold?net/sold:null,revpar:rooms?net/rooms:null};
}
// Only explicit player confirmations change this fictional ledger. No bridge to PMS or SC fixtures.
export function record(stock:Inventory,day:number,id:string,state:State,net:number,revision:number,actor:string){
  if(actor!=='A02'||revision!==stock.entries.length||!roomById(id)||!Number.isSafeInteger(day)||
    !Number.isSafeInteger(net)||net<0||net>1e9||!['sold','maintenance','available'].includes(state))return false;
  const night=stock.nights[day]??{},old=night[id]?.state??'available';
  if(old===state||old!=='available'&&state!=='available'||state!=='sold'&&net!==0)return false;
  stock.nights[day]=night;
  night[id]={state,net};
  stock.entries.push({day,id,old,state,net,actor:'A02'});
  return true;
}
