import {employee,plans} from '../management/simulation/officeWork';
import {apply,createBook,day,hh,requireThat,stamp,type Actor,type Book,type Command} from './ledger';
import {cutId,freeze,totals,type Cut,type Handover} from './settlement';
import {arrivalHistory,captureFrame} from './arrivalHistory';
import {advanceVisits,type Conditions} from './arrivals';
import {captureShift,timelineSender} from './timelineReport';
import {crossedReport} from './reportClock';
import type {Workspace} from '../management/simulation/workspace';

export type Attachment=Pick<Cut,'id'|'scope'|'name'|'at'|'version'> & {
 state:'pending'|'generating'|'ready'|'error';size:number;read:boolean;error?:string;requested?:boolean;
};
const stores=['books','operations','snapshots','mail','files'];
let database:Promise<IDBDatabase>|undefined;
function db(){
 return database??=new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open('maison-an-stage-v83',1);
  req.onupgradeneeded=()=>{for(const name of stores)req.result.createObjectStore(name);};
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
}
function get<T>(r:IDBRequest):Promise<T>{
 return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
}
async function tx<T>(names:string[],action:(s:(key:string)=>IDBObjectStore)=>Promise<T>,mode:IDBTransactionMode='readwrite'){
 const transaction=(await db()).transaction(names,mode);
 const done=new Promise<void>((resolve,reject)=>{
  transaction.oncomplete=()=>resolve();
  transaction.onabort=()=>reject(transaction.error??Error('Không lưu được phiên.'));
 });
 try{
  const result=await action(k=>transaction.objectStore(k));
  await done;return result;
 }catch(e){try{transaction.abort();}catch{/* already rolled back */}await done.catch(()=>{});throw e;}
}
export const snapshot=(id:string)=>tx(['snapshots'],s=>get<Cut>(s('snapshots').get(id)),'readonly');
export const file=(id:string)=>tx(['files'],s=>get<Blob>(s('files').get(id)),'readonly');
export function download(blob:Blob,name:string){
 requireThat(blob?.size,'Không đọc được tệp. Hãy thử tạo lại.');
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.download=name;a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function enqueue(c:Cut,s:(key:string)=>IDBObjectStore){
 const {id,scope,name,at,version}=c;
 const mail:Attachment={id,scope,name,at,version,state:'pending',read:false,size:0};
 s('snapshots').add(c,id);s('mail').add(mail,id);
}
export async function submit(scope:string,revision:number,actor:Actor,op:string,c:Command){
 return tx(['books','operations'],async s=>{
  const key=scope+':'+actor.role+':'+actor.id+':'+op;
  const previous=await get<{result?:string}>(s('operations').get(key));
  if(previous)return previous.result;
  const b=await get<Book>(s('books').get(scope));
  requireThat(b?.schema===1&&b.revision===revision,'Sổ đã thay đổi ở thẻ khác. Kiểm tra lại trước khi xác nhận.');
  const result=apply(b,actor,op,c);
  b.revision++;s('books').put(b,scope);s('operations').add({result},key);return result;
 });
}
function handover(w:Workspace):Handover{
 const s=w.data,at=s.minute,profile=s.profile;
 const tasks=(s.shift.work?.tasks??[]).filter(t=>t.status!=='done'||day(t.delivered??0)===day(at)).map(t=>[
  plans.find(p=>p[0]===t.unit)?.[1]??t.unit,t.id,t.title,employee(t.assignee)?.name??t.assignee,t.status==='done'?'Đã nghiệm thu':t.due<at?'Quá hạn':'Đang chờ',stamp(t.due),t.reason||t.next]);
 const meetings=s.meetings.filter(m=>day(m.start)===day(at)).map(m=>hh(m.start)+' · '+m.seats.join(', ')+' · '+m.state+' · '+(m.agenda||'Họp điều hành')+' · '+s.decisions.filter(d=>d.meeting===m.id).map(d=>d.owner+' '+d.status).join(', '));
 const signals=s.shift.journal.filter(e=>day(e.at)===day(at)&&['escalate','handoff'].includes(e.action)&&!e.caseId.includes('405')).slice(-8)
  .map(e=>hh(e.at)+' · '+e.actor+' → '+e.to+' · '+e.note+' · hạn '+hh(e.due));
 return {profile:profile?profile.honorific+' '+profile.name:'Giám đốc',tasks,meetings,signals};
}
function conditions(board:Workspace):Conditions{
 const s=board.data,w=s.shift.work;
 const busy=new Set<string>(w?.absent);
 if(s.shift.absent)busy.add(s.shift.absent);
 if(board.live&&!board.scheduled)for(const id of board.live.seats)busy.add(id);
 for(const trip of w?.trips??[])if(!trip.finished)busy.add(trip.actor);
 return {transit:true,stock:s.pa01,busy:[...busy],blocked:!!w?.blockedRoute,lift:!!board.liftInUse?.(),
  linen:w?.materials!==false,tea:s.business.service.staff>0&&s.business.service.tea>s.business.service.external};
}
async function advance(scope:string,at:number,work:Handover,legacy:boolean,context?:Conditions){

 const frames=new Map<number,ReturnType<typeof captureFrame>>();
 const committed=await tx(['books','mail','snapshots'],async s=>{
  const old=await get<Book|undefined>(s('books').get(scope));
  if(old&&(old.now>at||old.now===at&&(!context||old.arrivals)))return old;
  const b=old??createBook(scope,at,legacy);
  requireThat(b.schema===1,'Phiên bản dữ liệu chưa tương thích.');
  if(!old&&[1020,1439].includes(at%1440))b.now--;
  const cuts:Cut[]=[];
  advanceVisits(b,at,()=>cuts.push(freeze(b,work)),context,(minute,d)=>frames.set(minute,captureFrame(d)));
  for(const cut of cuts){
   if(cut.at%1440===1439){
    const earlier=await get<Cut|undefined>(s('snapshots').get(cutId(b,cut.at-419)));
    if(earlier)cut.previous=totals(earlier.book);
   }
   enqueue(cut,s);
  }
  b.revision++;s('books').put(b,scope);
  return b;
 });
 arrivalHistory.record(committed,frames);
 return committed;
}
const change=(id:string,edit:(a:Attachment)=>boolean)=>tx(['mail'],async s=>{
 const a=await get<Attachment>(s('mail').get(id));
 if(!edit(a))return false;
 s('mail').put(a,id);return true;
});
function render(c:Cut){
 return new Promise<Blob>((resolve,reject)=>{
  const worker=new Worker(new URL('./word.worker.ts',import.meta.url),{type:'module'});
  const end=()=>{clearTimeout(timer);worker.terminate();};
  const timer=setTimeout(()=>{end();reject(Error('Tạo Word quá thời gian.'));},45000);
  worker.onmessage=e=>{end();if(e.data instanceof Blob)resolve(e.data);else reject(Error('Không tạo được tài liệu.'));};
  worker.onerror=()=>{end();reject(Error('Không nạp được trình soạn Word.'));};
  worker.postMessage(c);
 });
}
const message=(e:unknown)=>e instanceof Error?e.name==='QuotaExceededError'?'Kho trình duyệt đã đầy. Hãy giải phóng dung lượng rồi thử lại.':e.message:'Không lưu được dữ liệu.';
type View={book?:Book;mail:Attachment[];error?:string;notice?:string;busy:boolean};
class Counter {
 private view:View={mail:[],busy:false};
 private scope='';
 private actor?:Actor;
 private board?:Workspace;
 private channel?:BroadcastChannel;
 private listeners=new Set<()=>void>();
 private jobs=new Set<string>();
 private queue=Promise.resolve();
 read=()=>this.view;
 subscribe=(fn:()=>void)=>{this.listeners.add(fn);return ()=>{this.listeners.delete(fn);};};
 private show(partial:Partial<View>){this.view={...this.view,...partial};this.listeners.forEach(fn=>fn());}
 fail=(e:unknown)=>this.show({error:message(e)});
 clear=()=>this.show({error:undefined});
 get gm(){return this.actor?.role==='gm';}
 nightAt(minute:number){return this.board?.data.pa01.nights[Math.floor(minute/1440)];}
 own=()=>this.view.book?.folios.filter(f=>f.owner===this.actor?.id)??[];
 private async refresh(notify=false){
  const scope=this.scope;
  if(!scope)return;
  const [book,mail]=await tx(['books','mail'],async s=>Promise.all([get<Book>(s('books').get(scope)),
   get<Attachment[]>(s('mail').getAll(IDBKeyRange.bound(scope+'_',scope+'_\uffff')))]),'readonly');
  if(scope!==this.scope||!book)return;
  this.show({book,mail:this.gm?mail.reverse():[]});
  if(notify)this.channel?.postMessage(scope);
  for(const a of mail){
   if(a.state==='pending'||a.state==='generating')this.produce(a.id);
   if(this.gm&&book.auto&&a.state==='ready'&&!a.requested&&a.at%1440===1439&&a.at>=book.now-1){
    if(await change(a.id,m=>!m.requested&&(m.requested=true)))await this.load(a);
   }
  }
 }
 private produce(id:string,retry=false){
  if(this.jobs.has(id))return;
  this.jobs.add(id);
  const run=async()=>{
   try{
    if(!await change(id,a=>{
     if(!retry&&(a.state==='ready'||a.state==='error'))return false;
     a.state='generating';delete a.error;return true;
    }))return;
    await this.refresh(true);
    const blob=await render(await snapshot(id));
    await tx(['files'],async s=>{s('files').put(blob,id);});
    const verified=await file(id);
    requireThat(verified.size===blob.size&&verified.size>0&&verified.type===blob.type,'Lỗi kiểm tra tệp.');
    await change(id,a=>{a.size=verified.size;a.state='ready';return true;});
   }catch(e){
    await change(id,a=>{a.state='error';a.error=message(e);return true;});
   }
   await this.refresh(true);
  };
  void (navigator.locks?navigator.locks.request('word:'+id,run):run()).catch(this.fail).finally(()=>this.jobs.delete(id));
 }
 bind(board:Workspace,role:Actor['role']){
  this.board=board;
  const guest='maison.guest.'+board.data.id;
  if(role==='guest'&&!sessionStorage.getItem(guest))sessionStorage.setItem(guest,crypto.randomUUID());
  this.actor={role,id:role==='guest'?sessionStorage.getItem(guest)!:board.data.profile?.name??''};
  this.scope='AGS:'+board.data.id;
  this.show({book:undefined,mail:[],error:undefined,notice:undefined,busy:false});
  if(typeof BroadcastChannel!=='undefined'){
   this.channel=new BroadcastChannel('maison-an-counter');
   this.channel.onmessage=e=>{if(e.data===this.scope)void this.refresh().catch(this.fail);};
  }
  const sender=timelineSender();
  let minute=-1;
  const sync=()=>{
   const s=board.data,at=s.minute,scope=this.scope;
   if(scope!=='AGS:'+s.id){this.scope='AGS:'+s.id;minute=-1;this.show({book:undefined,mail:[],error:undefined});return;}
   if(board.blocked||!board.saved){this.fail(Error('Phiên đã đổi hoặc chưa được lưu. Hãy mở lại.'));return;}
   if(this.gm&&s.profile)this.actor!.id=s.profile.name;
   if(!s.profile&&!s.visitor||minute===at)return;
   const work=handover(board),legacy=s.revision>1&&!s.visitor;
   const context=(this.gm&&s.profile||role==='guest')?conditions(board):undefined;
   const type=this.gm&&context&&crossedReport(minute,at);
   const report=type?captureShift(board,type):undefined;
   minute=at;
   this.queue=this.queue.then(async()=>{
    const book=await advance(scope,at,work,legacy,context);
    if(board===this.board&&book.now===at)board.operations?.settle?.(book);
    if(report&&book.now===at)void sender.send(book,report);
    await this.refresh(true);
   }).catch(e=>{minute=-1;this.fail(e);});
  };
  const stop=board.subscribe(sync);sync();
  const focus=()=>{sync();void this.refresh().catch(this.fail);};
  window.addEventListener('focus',focus);
  return ()=>{stop();window.removeEventListener('focus',focus);this.channel?.close();this.channel=undefined;
   sender.dispose();
   this.actor=undefined;this.board=undefined;this.scope='';this.show({book:undefined,mail:[]});};
 }
 confirmVisit=(id:string)=>{
  const scope=this.scope,board=this.board;
  if(!this.gm||!board)return;
  this.queue=this.queue.then(async()=>{
   if(this.scope!==scope||!this.gm||board!==this.board||board.data.business.paused)return;
   await tx(['books'],async s=>{
    const b=await get<Book>(s('books').get(scope));
    const v=b?.arrivals?.guests?.find(g=>g.id===id&&g.phase==='offer');
    if(!v)return;
    v.due=b.now;
    advanceVisits(b,b.now,()=>{},conditions(board));
    b.revision++;
    s('books').put(b,scope);
   });
   await this.refresh(true);
  }).catch(this.fail);
 };
 wait=async(at:number)=>{
  const board=this.board;
  if(!board||this.gm)return;
  this.clear();
  if(board.blocked||board.data.business.paused){this.fail(Error('Đồng hồ đang tạm dừng hoặc đang do Giám đốc điều khiển.'));return;}
  if(at<=board.data.minute||at>board.data.minute+1440){this.fail(Error('Hãy chọn giờ tiếp theo trong 24 giờ.'));return;}
  this.show({busy:true});
  try{board.tick(at-board.data.minute);await this.queue;}catch(e){this.fail(e);}finally{this.show({busy:false});}
 };
 act=async(c:Command,op:string=c.type==='result'?c.id+'-'+c.intent+'-'+c.outcome:crypto.randomUUID())=>{
  const {book,busy}=this.view,actor=this.actor;
  if(busy||!book||!actor)return;
  this.show({busy:true,error:undefined});
  try{
   await this.queue;
   requireThat(this.scope===book.id&&this.actor===actor,'Phiên đã đổi.');
   // A guest click can race the 2-second clock flush. Only rebase a pure
   // same-day tick. Any change to a folio, hold, tariff or room still
   // requires review, and submit checks the revision again inside IndexedDB.
   const current=this.view.book;
   const clockOnly=actor.role==='guest'&&current&&current.revision>book.revision&&
     current.now>book.now&&day(current.now)===day(book.now)&&
     JSON.stringify({...book,now:current.now,revision:current.revision})===JSON.stringify(current);
   const result=await submit(book.id,clockOnly?current.revision:book.revision,actor,op,c);
   await this.refresh(true);return result??true;
  }catch(e){this.fail(e);await this.refresh().catch(this.fail);}
  finally{this.show({busy:false});}
 };
 get visitor(){return this.actor?.role==='guest'?this.actor.id:undefined;}
 async creditTour(run:import('./stayTour').StayTour){
  const scope=this.scope,owner=this.visitor;
  if(!scope||!owner||run.owner!==owner||!run.done||run.percent!==100||run.error)return;
  const {runId,points}=run;
  try{
   await tx(['books'],async stores=>{
    const books=stores('books'),book=await get<Book>(books.get(scope));
    if(!book||scope!==this.scope||owner!==this.visitor||book.tourCredits?.[runId])return;
    (book.tourCredits??={})[runId]={owner,points,at:book.now};
    book.revision++;books.put(book,scope);
   });
   if(scope===this.scope&&this.visitor===owner)await this.refresh(true);
  }catch(e){if(scope===this.scope&&this.visitor===owner)this.fail(e);}
 }
 private authorize(a:Attachment){requireThat(this.gm&&this.scope===a.scope,'Chỉ dành cho Giám đốc.');}
 async load(a:Attachment){
  try{this.authorize(a);const blob=await file(a.id);this.authorize(a);download(blob,a.name);
   await change(a.id,m=>{m.requested=m.read=true;return true;});await this.refresh(true);
  }catch(e){this.fail(e);}
 }
 async open(a:Attachment){
  this.authorize(a);const cut=await snapshot(a.id);this.authorize(a);
  await change(a.id,m=>m.read=true);await this.refresh(true);return cut;
 }
 retry(a:Attachment){this.authorize(a);this.produce(a.id,true);}
 remind(id:string,at:number){
  const board=this.board;
  if(!this.gm||!board||board.blocked)return;
  try{
   const next=board.followUp(id,at);
   this.show({error:undefined,notice:id+' · Đã hẹn báo lại '+stamp(next)});
  }catch(e){this.fail(e);}
 }
 async amend(a:Attachment,reason:string){
  try{
   this.authorize(a);
   const source=await snapshot(a.id),book=this.view.book;
   requireThat(reason.trim().length>=4&&book&&a.version===1,'Cần lý do và bản gốc.');
   const updated=structuredClone(source.book);
   const late=book.rows.filter(r=>r.seq>source.last&&['refund','discount'].includes(r.kind)&&source.source.includes(r.ref??''));
   requireThat(late.length,'Chưa có điều chỉnh tài chính liên quan.');
   for(const r of late)updated.rows.push({...r,at:a.at,day:day(a.at),label:stamp(r.at)+' · '+r.label});
   updated.seq=book.seq;
   const cut=freeze(updated,source.work,source.previous,2,this.actor!.id+' · '+reason);
   this.authorize(a);
   await tx(['snapshots','mail'],async s=>enqueue(cut,s));await this.refresh(true);
  }catch(e){this.fail(e);}
 }
}
export const counter=new Counter();
