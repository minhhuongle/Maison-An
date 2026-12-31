import assert from 'node:assert/strict';
import {Workspace} from '../src/pages/hotel-tour/management/simulation/workspace';
import {createBook,rooms,type Stay} from '../src/pages/hotel-tour/commerce/ledger';
import {captureShift,timelineReport,timelineSender} from '../src/pages/hotel-tour/commerce/timelineReport';
import {crossedReport} from '../src/pages/hotel-tour/commerce/reportClock';
import {onRequest,handleReport} from '../functions/api/send-timeline-report.js';

async function test(){
 const store=new Map<string,string>();
 const board=new Workspace({getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)} as Storage);
 const am='MORNING_GM_TODO',pm='EVENING_BACKLOG';
 assert.equal(crossedReport(509,513),am);
 assert.equal(crossedReport(1109,1112),pm);
 assert.equal(crossedReport(1120,509),undefined);
 assert.equal(crossedReport(-1,1112),undefined);
 assert.equal(crossedReport(510,520),undefined);
 assert.equal(crossedReport(1439,1954),am);
 board.setProfile('Giám đốc','Chị',509);
 const reports:ReturnType<typeof captureShift>[]=[];
 let last=board.data.minute;
 board.subscribe(()=>{
   const now=board.data.minute,type=crossedReport(last,now);
   if(type)reports.push(captureShift(board,type));
   last=now;
 });
 board.tick(1445);
 assert.deepEqual(reports.map(d=>[d.simDay,d.at%1440,d.reportType]),[[1,510,am],[1,1110,pm],[2,510,am]]);
 const book=createBook('test',reports[1].at);
 book.rooms[rooms[0].roomId]='dirty';
 book.rooms[rooms[1].roomId]='repair';
 book.folios.push({room:'405',state:'in',incident:{id:'AC'},dispute:'minibar',inspection:'extra'} as Stay);
 const backlog=timelineReport(book,reports[1]);
 assert.ok(backlog.reportType===pm);
 assert.ok(backlog.urgent.some(t=>t.task.includes(rooms[0].roomId)));
 assert.ok(backlog.carryover.some(t=>t.task.includes(rooms[1].roomId)));
 assert.deepEqual(backlog.urgent.filter(t=>t.task.startsWith('Phòng 405 ·')).map(t=>t.department),['Lễ tân','Kỹ thuật','Buồng phòng']);
 backlog.carryover[0].action='<script>alert(0)</script>';
 const todo=timelineReport(createBook('test',reports[2].at),reports[2],backlog.carryover);
 assert.ok(todo.reportType===am);
 assert.deepEqual(todo.carryover,backlog.carryover);
 const handler=(data:unknown,env={},origin='https://hotel.test')=>onRequest({env,request:new Request('https://hotel.test/api/send-timeline-report',{
  method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)
 })});
 assert.equal((await handler(todo)).status,503);
 assert.equal((await handler({...todo,to:'unsafe'})).status,400);
 assert.equal((await handler({...todo,reportType:'other'})).status,400);
 assert.equal((await handler(backlog,{},'https://other.test')).status,403);
 const sendLocal=(cfg?:unknown)=>handleReport(new Request('http://localhost:5173/api/send-timeline-report',{
  method:'POST',headers:{origin:'http://localhost:5173','content-type':'application/json'},body:JSON.stringify(todo)
 }),{RESEND_TO:address},true,cfg);
 const address='gm@example.invalid';
 let submitted=0;
 const smtp={from:'test@example.org',recipients:[address],transport:{
  sendMail:async(m:{to:string[],html:string})=>{
   assert.deepEqual(m.to,[address]);assert(m.html.includes('Bãi xe'));submitted++;
   return {accepted:[address]};
  }
 }};
 assert.equal((await sendLocal({...smtp,recipients:[]})).status,403);
 assert.deepEqual(await (await sendLocal(smtp)).json(),{ok:true,preview:false});
 assert.equal(submitted,1);
 const info=console.info;
 try{
  console.info=()=>{};
  assert.deepEqual(await (await sendLocal()).json(),{ok:true,preview:true});
 }finally{console.info=info;}
 const real=globalThis.fetch;
 const calls:{subject:string;to:string[];html:string;key:string}[]=[];
 try{
  globalThis.fetch=async (url,opts)=>{
   assert.equal(url,'https://api.resend.com/emails');
   const headers=new Headers(opts?.headers);
   assert.equal(headers.get('Authorization'),'Bearer test-key');
   calls.push({...JSON.parse(String(opts?.body)),key:headers.get('Idempotency-Key')});
   return Response.json({id:'stub'});
  };
  for(const destination of [undefined, 'bad', 'a@example.invalid,b@example.invalid']){
   assert.equal((await handler(todo,{RESEND_API_KEY:'test-key',RESEND_TO:destination})).status,503);
  }
  assert.equal(calls.length,0);
  for(const data of [backlog,todo,todo]){
   assert.deepEqual(await (await handler(data,{RESEND_API_KEY:'test-key',RESEND_TO:address})).json(),{ok:true,preview:false});
  }
  assert.equal(calls[0].subject,'[Aurelia Grand Saigon - Ngày 1] Báo Cáo Tồn Đọng Cuối Ngày (06:30 PM)');
  assert.equal(calls[1].subject,'[Aurelia Grand Saigon - Ngày 2] To-Do Checklist Điều Hành Giám Đốc (08:30 AM)');
  assert.ok(calls[0].html.includes('Bồi thường 200%')&&calls[0].html.includes('Bãi xe'));
  assert.ok(calls[0].html.includes('Bảng A')&&calls[0].html.includes('Bảng B'));
  assert.ok(calls[1].html.includes('3 Bellboy')&&calls[1].html.includes('Việc chuyển giao'));
  for(const c of calls){
   assert.deepEqual(c.to,['gm@example.invalid']);
   assert.ok(c.html.includes('&lt;script&gt;')&&!c.html.includes('<script>'));
  }
  assert.equal(calls[1].key,calls[2].key);
  assert.notEqual(calls[0].key,calls[1].key);
  const storage=()=>{
   const data=new Map<string,string>();
   return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)};
  };
  const notices:string[]=[],intervals:number[]=[],payloads:typeof todo[]=[];
  Object.assign(globalThis,{sessionStorage:storage(),localStorage:storage(),
   document:{createElement:()=>({setAttribute(){},remove(){},style:{}}),body:{appendChild:(t:HTMLElement)=>notices.push(t.textContent!)}},
   window:{setTimeout:(fn:()=>void,ms:number)=>{intervals.push(ms);fn();},clearTimeout(){}}
  });
  globalThis.fetch=async (_url,opts)=>{
   payloads.push(JSON.parse(String(opts?.body)));
   return Response.json({ok:true,preview:false});
  };
  const sender=timelineSender();
  await Promise.all([sender.send(book,reports[1]),sender.send(book,reports[1])]);
  await timelineSender().send(book,reports[1]);
  await sender.send(createBook('test',reports[2].at),reports[2]);
  assert.deepEqual(intervals,[4000,4000]);
  assert.deepEqual(payloads[1].carryover,payloads[0].carryover);
  assert.equal(notices[0],'Agent AI đã tự động gửi Báo cáo Tồn đọng (Dứt điểm ca đêm & Chuyển ngày sau) Ngày 1 tới email');
  assert.equal(notices[1],'Agent AI đã tự động gửi To-Do Checklist Giám đốc Ngày 2 (08:30 AM) tới email');
  await sender.send(createBook('test',reports[2].at),{...reports[2],simDay:3});
  assert.deepEqual(payloads[2].carryover,[]);
  sender.dispose();
  globalThis.fetch=async()=>Response.json({}, {status:429});
  assert.equal((await handler(todo,{RESEND_API_KEY:'test-key',RESEND_TO:address})).status,502);
 }finally{globalThis.fetch=real;}
 console.log('GM timeline, full-day seek, task split, HTML, origin, fixed recipient, mocked Resend success & failure OK');
}
test().catch(e=>{console.error(e);process.exitCode=1;});
