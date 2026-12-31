// Replace only IndexedDB in headless geometry tests. Payment and handoff use
// the same domain rules and Journey transition as the interactive client.
import assert from 'node:assert/strict';
import {apply,createBook,day,type Command} from '../src/pages/hotel-tour/commerce/ledger';
import {advanceBook} from '../src/pages/hotel-tour/commerce/settlement';
import {counter} from '../src/pages/hotel-tour/commerce/store';
import type {Journey} from '../src/pages/hotel-tour/journey';

export function paidVisit(j:Journey,room:string,ticket:'tea'|'pool'|'both'='tea'){
 const b=createBook('layout-test',20000*1440+840),start=day(b.now);
 let sequence=0;
 const cmd=(c:Command)=>apply(b,{id:'guest',role:'guest'},String(++sequence),c);
 const sync=()=>{
  const {read,own}=counter;
  try{
   counter.read=()=>({book:b,mail:[],busy:false});
   counter.own=()=>b.folios;
   j.reconcileGuest(b.folios[0].id,true);
  }finally{counter.read=read;counter.own=own;}
 };
 assert.equal(j.get().panel,'reception');
 assert.equal(j.get().keycard,false);
 const id=cmd({type:'reserve',room,start,end:start+1,people:2,...(!room?{ticket,slot:'14:00'}:{})})!;
 cmd({type:'pay',purpose:'advance',full:true,method:'card',id});
 assert.throws(()=>cmd({type:room?'assign':'redeem',id}));
 cmd({type:'result',intent:b.folios[0].payment!.id,id,outcome:'success'});
 cmd({type:room?'assign':'redeem',id});
 sync();
 assert.equal(j.get().keycard,!!room);
 if(room)assert.equal(j.get().roomId,room);
 else assert.equal(j.get().dayPass?.service,ticket);
 return ()=>{
  assert.equal(j.get().panel,'confirmed');
  advanceBook(b,b.now+1200,()=>{});
  cmd({type:'inspect',id});cmd({type:'accept',id});cmd({type:'close',id});sync();
  assert.ok(b.folios[0].invoice);assert.equal(j.get().checkedIn,false);
 };
}
