import {paRooms} from './pa01';
import {inventory,type Night} from './roomLedger';

// A stable observation roster. Live arrivals take priority over background
// stays. Never write observation guests to the booking or payment ledger.
const target=Math.round(paRooms.length*.8);
// Interleave rows by relative capacity, not a flat quota per floor.
const order=[...new Set(paRooms.map(r=>r.floor))].flatMap(f=>{
  const rooms=paRooms.filter(r=>r.floor===f);
  return rooms.map((r,i)=>({r,rank:(i+.5)/rooms.length}));
}).sort((a,b)=>a.rank-b.rank).map(entry=>entry.r);

const opening=inventory(0).nights[0];
export function occupiedRooms(live:ReadonlySet<string>,night:Night=opening){
  const occupied=new Set<string>();
  for(const r of paRooms){
    if(live.has(r.roomId)||night[r.roomId]?.state==='sold')occupied.add(r.roomId);
  }
  for(const r of order){
    if(occupied.size>=target)break;
    if(night[r.roomId]?.state!=='maintenance')occupied.add(r.roomId);
  }
  return occupied;
}
