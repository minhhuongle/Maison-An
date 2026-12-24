import {contained,type Floor,type XY} from '../../building';
import {offices} from '../../pa01';
import type {Book} from '../../commerce/ledger';
import type {Job,Workflow,Worker} from './officeWork';
import type {AgentId} from './scenarios';

export type OfficeInput={gm?:{at:XY;floor:Floor};book?:Book;files?:string[];rate?:number};
type Phase='request'|'source'|'collect'|'bring'|'show'|'insert'|'return'|'prepare'|'submit'|'read'|'feedback'|'back'|'revise'|'sign'|'filed';
export type Exchange={
 phase:Phase;since:number;carrier:string;partner:string;at:XY;holding?:string;
 photo?:string;next:string;versions:{at:number;by:string;body:string}[];
};
const dist=(a:XY,b:XY)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// A visibility graph for the two rows and the centre aisle. Recompute from the
// actual stopping point whenever a visitor occupies the shortest path.
export function stepToward(o:typeof offices[number],slot:number,from:XY,to:XY,input:OfficeInput){
 const rects=[...o.benches,...o.stations.flatMap(s=>s.slot===slot?[s.desk]:[s.desk,s.chair])];
 const gm=input.gm?.floor===o.floor?input.gm.at:undefined;
 const clear=([x,z]:XY)=>{
   if(!contained(x,z,o.rect,-.34)||rects.some(r=>contained(x,z,r,.23)))return false;
   return !gm||Math.hypot(x-gm[0],z-gm[1])>=.49;
 };
 function open(a:XY,b:XY){
   const n=Math.ceil(dist(a,b)/.065);
   for(let i=1;i<=n;i++)if(!clear([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))return false;
   return true;
 }
 if(!clear(to))return;
 let target=to;
 if(!open(from,to)){
   const nodes:XY[]=[from,to];
   for(const x of [-.82,0,.82])for(const z of [from[1],to[1],o.z,o.z+o.side*2.36,o.z-o.side*.91]){
     const point:XY=[o.x+x,z];
     if(clear(point))nodes.push(point);
   }
   const best=nodes.map(()=>Infinity),via=nodes.map(()=>0),used=new Set<number>();
   best[0]=0;
   while(used.size<nodes.length){
     let u=-1;
     for(let i=0;i<nodes.length;i++)if(!used.has(i)&&(u===-1||best[i]<best[u]))u=i;
     if(u<0||!Number.isFinite(best[u]))return;
     if(u===1)break;
     used.add(u);
     nodes.forEach((node,i)=>{
       const cost=best[u]+dist(nodes[u],node);
       if(cost<best[i]&&open(nodes[u],node)){best[i]=cost;via[i]=u;}
     });
   }
   let i=1;while(via[i])i=via[i];
   target=nodes[i];
 }
 const t=Math.min(1,.91/((input.rate||1)*Math.max(.001,dist(from,target))));
 return [from[0]+(target[0]-from[0])*t,from[1]+(target[1]-from[1])*t] as XY;
}
export function exchange(w:Workflow,t:Job,at:number,staff:Worker[],busy:Set<AgentId>,input:OfficeInput){
 const worker=(id:string)=>staff.find(p=>p.id===id)!;
 const author=worker(t.assignee),lead=worker(t.leader),helper=worker(t.unit+'-0'),kitchen=worker('food-0');
 const o=offices[author.room],tea=t.unit==='marketing';
 const seat=(p:Worker)=>o.stations[p.slot].seat;
 const free=(p:Worker)=>!busy.has(p.role)&&!w.absent.includes(p.id)&&
    !w.trips.some(q=>!q.finished&&q.actor===p.role);
 if(!t.exchange){
   if(author.room!==lead.room)return;
   const carrier=tea?helper:author;
   t.exchange={phase:tea?'request':'prepare',since:at,carrier:carrier.id,partner:tea?author.id:lead.id,
    at:[...seat(carrier)],next:carrier.id,versions:[{at,by:author.id,body:tea?'Trà chiều cuối tuần · bản thảo, thiếu ảnh khay bánh':t.title+' · '+t.output}]};
   t.status='active';t.next=tea?'Đợi ảnh từ nhà hàng':'Chuyển hồ sơ cho '+lead.name;
   t.history.push({at,who:author.id,step:'draft',text:tea?helper.first+' ơi, bài trà chiều còn thiếu ảnh khay bánh.':'Đã lưu '+t.title.toLowerCase()+'. Em mang hồ sơ lên nhé.'});t.rev++;
   return;
 }
 const e=t.exchange;
 if(e.phase==='filed')return;
 const carrier=worker(e.carrier),partner=worker(e.partner);
 const change=(next:Phase,who:Worker,text:string,recipient:Worker)=>{
   t.status=['read','feedback','show','insert'].includes(next)?'consult':'active';
   e.phase=next;e.since=at;e.next=recipient.id;t.reason='';t.next=text;t.rev++;
   t.history.push({at,who:who.id,text,step:next});
 };
 const wait=(why:string)=>{t.reason=why;t.next='Giữ nguyên bản '+e.versions.length+' · thử lại khi đủ điều kiện';};
 if(!free(carrier)||!free(author))return wait('Đã lưu nháp · chờ '+(!free(carrier)?carrier.name:author.name)+' trở lại');
 const elapsed=at-e.since;
 if(elapsed<2)return;
 const walk=(dest:XY)=>{
   const next=!w.blockedRoute&&stepToward(o,carrier.slot,e.at,dest,input);
   if(!next){wait('Lối đi bị chặn · đã giữ hồ sơ');return false;}
   t.reason='';e.at=next;return dist(dest,next)<.001;
 };
 const front:XY=[o.x+.36,o.desk[1]+o.side*.79];
 const along:XY=[seat(author)[0]-.8,seat(author)[1]];
 const draft=()=>e.versions.at(-1)!.body;
 switch(e.phase){
   case 'request':
    change('source',helper,'Để mình hỏi nhà hàng và kiểm tra ảnh trước khi gửi.',kitchen);break;
   case 'source':{
    const order=w.tasks.find(q=>q.owner===kitchen.id&&q.day===t.day);
    if(!w.materials||!free(kitchen)||!order||order.progress===0)return wait('Chờ bếp xác nhận khay bánh và gửi ảnh');
    e.photo=order.id+'/tray';e.holding=e.photo;
    order.history.push({at,who:kitchen.id,step:'photo',text:'Đã gửi ảnh khay bánh cho '+helper.name+' · '+t.id});order.rev++;
    change('collect',helper,'Nhà hàng vừa gửi ảnh. Mình mang máy qua đây.',author);break;
   }
   case 'collect':change('bring',helper,'Đang mang máy tính bảng tới '+author.first+'.',author);break;
   case 'bring':
    if(walk(along))change('show',helper,author.first+', xem ảnh khay bánh này nhé.',author);break;
   case 'show':
    if(!e.photo||dist(e.at,seat(author))>1)return wait('Chưa nhận được ảnh tại bàn');
    e.holding=undefined;
    e.versions.push({at,by:author.id,body:'Trà chiều cuối tuần · ảnh '+e.photo});
    change('insert',author,'Mình chọn ảnh này. Đã chèn vào bản 2, cảm ơn '+helper.first+'.',helper);break;
   case 'insert':change('return',helper,'Mình về bàn rà tiếp phản hồi nhé.',author);break;
   case 'return':
    if(walk(seat(helper))){
      e.carrier=author.id;e.partner=lead.id;e.at=[...seat(author)];
      change('prepare',author,'Em đã lưu bản có ảnh. Chị xem giúp em nhé.',lead);
    }break;
   case 'prepare':
    if(!free(lead))return wait('Đã nhắn '+lead.name+' · chờ rảnh');
    e.holding=t.id;change('submit',author,'Đang chuyển bản '+e.versions.length+' cho '+lead.first+'.',lead);break;
   case 'submit':
    if(!free(lead))return wait('Chờ trưởng phòng trở lại');
    if(walk(front))change('read',author,'Em gửi '+t.title.toLowerCase()+'. Chị xem giúp em nhé.',lead);break;
   case 'read':
    if(!free(partner)||dist(e.at,front)>.02)return wait('Đợi người nhận tại bàn');
    e.holding=undefined;
    change('feedback',lead,tea?'Em thêm khung giờ phục vụ giúp chị.':'Ghi nguồn '+t.source+' và chuyển bản mới cho tôi nhé.',author);break;
   case 'feedback':
    change('back',author,'Em sẽ sửa và gửi lại ngay tại bàn.',lead);break;
   case 'back':
    if(walk(seat(author)))change('revise',author,'Đang bổ sung '+(tea?'giờ phục vụ':t.source)+'.',lead);break;
   case 'revise':
    if(elapsed<5)return;
    e.versions.push({at,by:author.id,body:draft()+(tea?' · phục vụ 14:00 – 17:30':' · nguồn '+t.source)});
    t.output=draft();change('sign',author,'Em đã sửa và gửi bản '+e.versions.length+' cho '+lead.first+'.',lead);break;
   case 'sign':
    if(!free(lead))return wait('Đợi duyệt bản đã sửa');
    change('filed',lead,'Đã nhận bản sửa '+e.versions.length+'. Tiếp tục đối chiếu '+t.source+'.',author);
    t.status='active';t.progress++;break;
 }
}
// Read only. The commercial book remains the sole source of monetary entries.
export function reconcile(w:Workflow,input:OfficeInput){
 const book=input.book;
 if(!book||!w.tasks.length)return;
 const deposits=book.rows.filter(r=>r.kind==='deposit'&&r.day===Math.floor(book.now/1440));
 const t=w.tasks.slice().reverse().find(q=>q.unit==='finance'&&q.slot===0&&q.day===Math.floor(book.now/1440));
 if(t){
   const invalid=deposits.filter(r=>!book.folios.some(f=>f.id===r.folio&&r.stay===f.stay)||!r.method||r.amount<=0);
   const value=deposits.map(r=>r.id+' · '+r.amount.toLocaleString('vi-VN')+' ₫').join(' / ');
   t.output=value?'Cọc '+value:'Chưa phát sinh tiền cọc';
   if(invalid.length){
     t.reason='Cần trưởng phòng đối chiếu '+invalid.map(r=>r.id).join(', ');
     t.next='Báo lệch cho Kế toán trưởng';
     if(!t.history.some(e=>e.step==='variance'&&e.text===t.reason)){
       t.history.push({who:t.assignee,at:book.now,step:'variance',text:t.reason});t.rev++;
     }
   }else if(t.reason.startsWith('Cần trưởng phòng đối chiếu'))t.reason='';
 }
 const schedule=w.tasks.slice().reverse().find(q=>q.unit==='admin'&&q.slot===3&&!q.delivered);
 if(schedule&&input.files?.length)schedule.output='Đã nhận '+input.files.join(' · ');
}

// Link the original dispatch, independent inspection and stock records to the
// responsible department. Never post a transaction or send a second request.
export function attachEvidence(work:Workflow,shift:import('./autonomy').Shift,opening:number){
 if(opening>=work.cursor)return;
 const day=Math.floor(work.cursor/1440);
 const jobs=new Map(work.tasks.filter(t=>t.day===day).map(t=>[t.owner,t]));
 const saved=work.days.at(-1);
 const link=(owner:string,id:string,at:number,ref:string,outcome:string)=>{
   const t=jobs.get(owner);
   if(!t||t.evidence?.some(e=>e.id===id))return;
   (t.evidence??=[]).push({id,at,ref,outcome});
   if(saved?.at===work.cursor){
     const frozen=saved.rows.find(q=>q.id===t.id);
     if(frozen)frozen.evidence=structuredClone(t.evidence);
   }
 };
 for(let i=shift.journal.length-1;i>=0;i--){
   const row=shift.journal[i];
   if(row.at<=opening)break;
   const {actor,to,action,caseId}=row;
   const owner=actor==='A39'?'house-1':actor==='A38'?'house-2':actor==='A50'?'engineering-3':
     actor==='A61'||actor==='A63'||actor==='A37'&&action==='verify'?'engineering-0':
     actor==='A44'||actor==='A47'?'food-0':to==='A02'?'admin-2':undefined;
   if(owner)link(owner,row.id,row.at,caseId,actor+' → '+to+' · '+row.note);
 }
 for(const trip of work.trips){
   if(!trip.finished||trip.finished<=opening)continue;
   const owner=trip.id.endsWith('/inspect')?'house-1':trip.id.endsWith('/linen')?'house-2':
     trip.id.endsWith('/repair')?'engineering-0':'food-0';
   link(owner,trip.id,trip.finished,trip.id,trip.title+' · '+trip.actor+' → '+trip.owner+' · '+trip.waiting+' phút chờ');
 }
 for(const p of work.posts??[]){
   if(p.at<=opening||p.status!=='returned'&&p.status!=='waiting')continue;
   link('safety-2',p.id+'/'+p.at,p.at,p.actor,p.summary);
   if(p.status==='waiting')link('people-1',p.id+'/'+p.at,p.at,p.history.at(-1)?.to??p.actor,p.summary);
 }
}
