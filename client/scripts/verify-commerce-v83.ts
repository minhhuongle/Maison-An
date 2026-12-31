import assert from 'node:assert/strict';
import {advanceDue,allocate,apply,balance,cardValid,createBook,lines,net,quote,remaining,validPass,type Method,type Command} from '../src/pages/hotel-tour/commerce/ledger';
import {estateAt} from '../src/pages/hotel-tour/estate';
import {advanceBook,freeze,totals as overall,type Cut} from '../src/pages/hotel-tour/commerce/settlement';
import {Workspace} from '../src/pages/hotel-tour/management/simulation/workspace';
// Isolate the guest ledger under test from concurrent banquet and parking receipts.
function totals(b:ReturnType<typeof createBook>){
 const t=overall(b),other=estateAt(b.id.replace(/^AGS:/,''),b.now).total;
 return {...t,income:t.income-other,received:t.received-other};
}
const d=Date.UTC(2026,11,19)/86400000;
const work={profile:'Chị Hương',tasks:[],signals:[],meetings:[]};
let book=createBook('AGS:test',d*1440+840),n=0,cuts:Cut[]=[];
function reset(){book=createBook('AGS:test',d*1440+840);cuts=[];}
function cmd(c:Command,gm=false){
 const copy=structuredClone(book);
 const result=apply(copy,gm?{role:'gm',id:'Hương'}:{role:'guest',id:'customer'},'op'+ ++n,c);
 book=copy;return result;
}
const f=()=>book.folios[0],id='F0001';
// The 405 → 406 incident uses Deluxe (T4), two nights at 2,000,000 VND each.
const reserve=(room='405',start=d,end=d+2)=>cmd({type:'reserve',room,start,end,people:1});
function pay(method:Method,full=false,purpose:'advance'|'order'|'balance'='advance'){
 cmd({type:'pay',id,method,purpose,full});
 const p=f().payment!;
 const receive:Command={type:'result',id,intent:p.id,outcome:'success',tender:p.amount+50000};
 cmd(receive);assert.throws(()=>cmd(receive));
}
function wait(day:number,minute:number){
 advanceBook(book,(d+day)*1440+minute,()=>cuts.push(freeze(book,work)));
}
function inRoom(full=false){reserve();pay('cash',full);cmd({type:'assign',id});}
function serve(item:string,post=true){
 cmd({type:'order',id,item,qty:1,post});
 if(!post)pay('card',false,'order');
 cmd({type:'serve',id});assert.throws(()=>cmd({type:'serve',id}));
}
reserve('405',d+1,d+3);assert.throws(()=>reserve('405',d+1,d+2));assert.throws(()=>cmd({type:'assign',id}));
pay('cash');assert.equal(net(book,f()),2000000);assert.equal(advanceDue(book,f()),0);
assert.throws(()=>cmd({type:'assign',id}));assert.throws(()=>cmd({type:'pay',id,method:'qr',purpose:'advance'}));
cmd({type:'bags',id});wait(1,840);cmd({type:'assign',id});assert(cardValid(book,f()));
assert.throws(()=>cmd({type:'assign',id}));assert.throws(()=>cmd({type:'reserve',room:'403',people:5,start:d+2,end:d+3}));
console.log('P01 P02 prepaid, future, overlapping, capacity, repeated handoff OK');
reset();reserve();
for(const outcome of ['cancel','failed'] as const){
 cmd({type:'pay',id,purpose:'advance',method:'card'});cmd({type:'result',id,intent:f().payment!.id,outcome});
 assert.equal(net(book,f()),0);
}
cmd({type:'pay',id,purpose:'advance',method:'qr'});const old=f().payment!.id;wait(0,845);
assert.throws(()=>cmd({type:'result',id,intent:old,outcome:'success'}));
cmd({type:'pay',id,purpose:'advance',method:'cash'});assert.throws(()=>cmd({type:'result',id,intent:f().payment!.id,outcome:'success',tender:5}));
cmd({type:'result',id,intent:f().payment!.id,outcome:'cancel'});
cmd({type:'pay',id,purpose:'advance',method:'card'});const intent=f().payment!.id;
cmd({type:'result',id,intent,outcome:'unknown'});assert.throws(()=>pay('card'));
cmd({type:'result',id,intent,outcome:'verify'});assert.equal(net(book,f()),2000000);
console.log('P03 P04 short cash, card failure, cancel, expiry, verification OK');
for(const [immediate,full,expected] of [[false,false,2850000],[true,false,2600000],[false,true,850000]] as const){
 reset();inRoom(full);
 assert.equal(quote(f()),4000000);assert.equal(totals(book).income,0);
 wait(0,870);serve('minibar');wait(0,960);serve('tea');wait(0,1140);serve('cocktail',!immediate);
 wait(0,1439);assert.equal(totals(book).income,2850000);
 wait(1,820);assert(f().incident);assert.throws(()=>cmd({type:'move',id}));
 assert.throws(()=>cmd({type:'approve',id}));cmd({type:'approve',id},true);cmd({type:'move',id});cmd({type:'gift',id});
 assert.throws(()=>cmd({type:'gift',id}));assert.equal(totals(book).cost,120000);
 assert.equal(f().room,'406');assert.equal(f().segments.length,2);
 cmd({type:'clean',room:'405'},true);cmd({type:'clean',room:'405'},true);
 wait(2,615);assert.equal(balance(book,f()),expected);assert.equal(totals(book).opening.debt,expected);
 cmd({type:'inspect',id});assert.throws(()=>cmd({type:'extra',id}));cmd({type:'accept',id});
 assert.throws(()=>cmd({type:'close',id}));cmd({type:'dispute',id});assert.throws(()=>pay('qr',false,'balance'));
 cmd({type:'resolve',id},true);pay('qr',false,'balance');cmd({type:'close',id});
 assert.throws(()=>cmd({type:'close',id}));assert.equal(book.rooms['406'],'dirty');
 assert.equal(net(book,f()),4850000);assert.equal(totals(book).income,0);
 assert.equal(allocate(lines(book,f())).reduce((n,a)=>n+a.amount,0),4850000);
 console.log('P05 P08 P09 immediate',immediate,'full',full,'settled',expected,'OK');
}
for(const ticket of ['pool','tea','both'] as const){
 reset();assert.equal(remaining(book,'pool','12:00'),0);
 cmd({type:'reserve',ticket,slot:'14:00',room:'',people:1,start:d,end:d+1});pay('card');
 assert.equal(totals(book).income,0);cmd({type:'redeem',id});assert(validPass(book,f()));assert(!cardValid(book,f()));
 assert.throws(()=>cmd({type:'redeem',id}));assert.throws(()=>serve('minibar'));
 cmd({type:'order',id,item:ticket==='pool'?'pool':'tea',qty:1,post:false});cmd({type:'serve',id});
 assert.equal(totals(book).income,quote(f()));wait(0,961);assert(!validPass(book,f()));
}
console.log('P06 tickets, capacity, benefits and expiry OK');
reset();reserve();pay('cash');cmd({type:'cancel',id});
const refund:Command={type:'refund',id,ref:book.rows.find(r=>r.method)!.id,amount:1000000,reason:'Khách hủy'};
assert.throws(()=>cmd(refund));cmd(refund,true);assert.throws(()=>cmd({...refund,amount:1000001},true));
cmd(refund,true);assert.equal(totals(book).received,0);assert.equal(totals(book).income,0);
reset();inRoom(true);wait(1,600);cmd({type:'inspect',id});cmd({type:'extra',id});cmd({type:'accept',id});
assert.equal(balance(book,f()),-1850000);assert.throws(()=>cmd({type:'close',id}));
cmd({...refund,amount:1850000},true);cmd({type:'close',id});assert.equal(balance(book,f()),0);
console.log('P07 P09 authority, partial + full refunds and early checkout OK');
reset();wait(3,0);assert.equal(cuts.length,6);assert.equal(new Set(cuts.map(c=>c.id)).size,6);
wait(2,0);assert.equal(cuts.length,6);assert.equal(totals(cuts[0].book).income,0);
for(const rate of [1,2,3]){
 const w=new Workspace();w.setProfile('Hương','Chị',1019);
 w.tick(rate);assert.equal(w.data.minute%1440,1019+rate);
 const pending=w.data.shift.work!.tasks.filter(t=>t.status!=='done').map(t=>t.id);
 w.tick(421);assert(pending.every(id=>w.data.shift.work!.tasks.some(t=>t.id===id)));
}
console.log('P11 P12 P13 P16 crossing, replay, carry-over, empty OK');
reset();inRoom();serve('cake');const charge=book.rows.find(r=>r.kind==='sale')!;
cmd({type:'discount',id,ref:charge.id,amount:10000,reason:'Bánh lỗi'},true);
assert.equal(totals(book).income,85000);assert.equal(totals(book).variance,0);
console.log('P17 discount and new item OK');
const data=new Map<string,string>();
const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)} as Storage;
const manager=new Workspace(storage);
manager.setProfile('Hương','Chị',840);
manager.tick(180);
const pending=manager.data.shift.work!.tasks.find(t=>t.status!=='done')!;
assert(pending);
const due=manager.followUp(pending.id,manager.data.minute);
manager.followUp(pending.id,manager.data.minute);
assert.equal(manager.data.followUps!.length,1);
assert.equal(due%1440,570);
const next=new Workspace(storage);
next.tick(due-next.data.minute);
assert.equal(next.data.followUps![0].sent,true);
assert.equal(next.data.shift.work!.tasks.find(t=>t.id===pending.id)?.due,pending.due);
console.log('P13 original task, deadline and unique 09:30 reminder restored OK');
