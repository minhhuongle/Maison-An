import {teaChoices,pastryChoices,type Journey} from '../journey';
import {storyBuilding,type Floor} from '../building';
import {apply,balance,createBook,day,rooms,type Command,type Stay} from './ledger';
import {advanceBook} from './settlement';
import {wallet} from './loyalty';

export const itineraries={
 reserved:['Đã đặt phòng','Nhận thẻ · Nghỉ ngơi · 1807 · RF · Trả phòng',5],
 walk:['Chưa đặt phòng','Chọn hạng phòng tại quầy · Nhận phòng · 1807 · Trả phòng',4],
 roof:['Rooftop, Hồ bơi & Trà chiều','Thang máy · Hồ vô cực · Nhà kính bốn mùa',3]
} as const;
export type Trip=keyof typeof itineraries;
type Cue={step:number;title:string;duration:number;ready?:()=>boolean};
const cue=(step:number,title:string,duration:number,ready?:()=>boolean):Cue=>({step,title,duration,ready});

// Each run owns its folio. A rehearsal must never check out a manual guest,
// take over their keycard or fast-forward the shared director's calendar.
export class StayTour {
 readonly book;
 readonly total;
 readonly runId=crypto.randomUUID();
 private sequence=0;
 private readonly script;
 private current?:Cue;
 private elapsed=0;
 private cueIndex=-1;
 // Cue counts by leg. A leg only completes once the last interaction succeeds.
 private get legSize(){
  if(this.trip==='roof')return [4,3,6][this.step-1];
  if(this.trip==='walk')return [7,6,3,5][this.step-1];
  return [5,6,3,11,5][this.step-1];
 }
 private clock=0;
 percent=0;
 step=1;
 title='Đón khách';
 paused=false;
 done=false;
 error='';
 points=0;
 get folio():Stay|undefined{return this.book.folios[0]}
 constructor(private world:Journey,readonly trip:Trip,today:number,readonly owner:string){
  this.total=itineraries[trip][2];
  this.book=createBook(this.runId,today*1440+840);
  this.script=this.stay();
 }
 private act(c:Command){
  return apply(this.book,{role:'guest',id:this.owner},String(++this.sequence),c);
 }
 private pay(purpose:'advance'|'balance'){
  const f=this.folio!,id=f.id;
  this.act({type:'pay',id,purpose,full:true,method:'card'});
  this.act({type:'result',id,intent:f.payment!.id,outcome:'success'});
 }
 private reserve(){
  const start=day(this.book.now);
  const ticket=this.trip==='roof'?(this.world.get().poolClosed?'tea':'both'):undefined;
  this.act({type:'reserve',room:ticket?'':'405',people:1,start,end:start+1,ticket,slot:ticket?'14:00':undefined});
  this.pay('advance');
 }
 private *lift(step:number,floor:Floor,name:string){
  const w=this.world,s=w.get;
  w.interact('lift-call');
  yield cue(step,'Đến thang máy · '+name,1,()=>s().lift.phase==='ready');
  w.interact(`lift-${floor}`);
  yield cue(step,'Thang máy → '+name,1,()=>s().floor===floor&&s().lift.phase==='idle'&&s().stage!=='cabin');
  if(s().panel)w.closePanel();
 }
 private *rooftop(step:number){
  const w=this.world,s=w.get,f=this.folio!,id=f.id;
  const wet=()=>!s().poolClosed&&f.ticket!=='tea';
  const dry=()=>!wet();
  if(wet()){
   w.interact('ladder');
   yield cue(step,'Hồ vô cực · Xuống nước',1,()=>dry()||s().water);
   if(wet()){
    w.setSwimStyle('breaststroke');
    w.walk([1,storyBuilding.rooftop.pool[1]]);
    yield cue(step,'Bơi ếch · Hồ vô cực',3,()=>dry()||!s().destination);
   }
   if(wet()){
    w.interact('ladder');
    yield cue(step,'Trở lại sàn hồ · Lau khô',1,()=>dry()||!s().water&&!s().action);
   }
  }
  if(dry()){
   w.walk(storyBuilding.rooftop.deck);
   yield cue(step,'Hồ tạm đóng · Ngắm cảnh bên hồ',2,()=>!s().destination);
   yield cue(step,'Nghỉ chân bên hồ',2);
  }
  const teaStep=this.trip==='roof'?3:step;
  w.interact('tea-host');
  yield cue(teaStep,'Nhà kính · Gặp nhân viên trà chiều',1,()=>s().panel==='tea-host');
  w.closePanel();w.sitForTea();
  yield cue(teaStep,'Nhà kính · Vào bàn trà',1,()=>!!s().teaSeated);
  w.interact('tea-menu');
  yield cue(teaStep,'Chọn trà cổ thụ và bánh scone',1,()=>s().panel==='tea-menu');
  this.act({type:'order',id,item:'tea',qty:1,post:!f.ticket});
  w.orderTea(teaChoices[0],pastryChoices[0]);
  yield cue(teaStep,'Trà chiều · Chuẩn bị và rót trà',1,()=>s().teaOrder?.phase==='served');
  this.act({type:'serve',id});w.tasteTea();
  yield cue(teaStep,'Thưởng trà trong nhà kính',3);
  w.standFromTea();
  yield cue(teaStep,'Kết thúc tiệc trà',1,()=>!s().interaction);
 }
 private *stay():Generator<Cue,void>{
  const w=this.world,s=w.get;
  if(this.trip!=='walk')this.reserve();
  w.interact('doors');
  yield cue(1,'T1 · Đón khách tại cửa chính',1,()=>s().panel==='doorman');
  w.closePanel();
  yield cue(1,'T1 · Đại sảnh',.4,()=>s().stage==='lobby');
  if(this.trip==='roof'){
   this.act({type:'redeem',id:this.folio!.id});
   w.reconcileGuest(this.folio!.id,true);w.closePanel();
   yield* this.lift(1,5,'RF');
   yield* this.rooftop(2);
   return;
  }
  w.interact('desk');
  yield cue(1,'T1 · Quầy lễ tân',1,()=>s().panel==='reception');
  w.chooseScenario(this.trip==='walk'?'walk-in':'reserved');
  if(this.trip==='walk'){
   const room=rooms.find(r=>r.roomId==='405')!;
   w.preference({floor:room.floor});
   yield cue(1,'Xem hạng phòng · '+[...new Set(rooms.map(r=>r.grade))].join(' / '),2.5);
   yield cue(1,'Đặt trực tiếp · '+room.grade+' · '+room.price.toLocaleString('vi-VN')+' ₫',2);
   this.reserve();
  }
  const f=this.folio!,id=f.id;
  yield cue(1,'Xác nhận đặt phòng · '+f.code,1.6);
  this.act({type:'assign',id});w.reconcileGuest(id,true);
  yield cue(1,'Nhận thẻ phòng '+f.room,2);
  w.closePanel();
  yield* this.lift(2,s().assigned!,'Phòng '+f.room);
  w.interact('locker');
  yield cue(2,'Mở cửa phòng '+f.room,1,()=>s().stage==='suite'&&!s().destination);
  w.roomService('bed');
  yield cue(2,'Vào phòng · Chuẩn bị nghỉ',1,()=>s().action==='LYING');
  yield cue(2,'Nghỉ ngơi tại phòng '+f.room,3);
  w.endActivity();
  yield cue(2,'Thức dậy',1,()=>!s().interaction);
  w.dial();
  yield cue(3,'Gọi 1807 · Phở bò và trà sen',1.6);
  const order={kind:'meal' as const,food:'Phở bò',drink:'Trà sen'};
  this.act({type:'call1807',id,room:f.room,order});
  w.orderSuite(order);
  yield cue(3,'1807 · Phục vụ bữa ăn tại phòng',12,()=>!!s().tray);
  yield cue(3,'Thưởng thức bữa ăn',3);
  if(this.trip==='reserved'){
   yield* this.lift(4,5,'RF');
   yield* this.rooftop(4);
  }
  yield* this.lift(this.total,1,'T1 · Đại sảnh');
  w.interact('desk');
  yield cue(this.total,'Trả phòng tại quầy lễ tân',1,()=>s().panel==='confirmed');
  // Settle the overnight stay on its own clock, never on the live timeline.
  advanceBook(this.book,f.out*1440+600,()=>{});
  this.act({type:'inspect',id});
  yield cue(this.total,'Sáng hôm sau · Kiểm tra phòng và hóa đơn',2);
  this.act({type:'accept',id});
  if(balance(this.book,f)>0)this.pay('balance');
  this.act({type:'close',id});w.reconcileGuest(id);
  yield cue(this.total,'Đã trả phòng · Đối soát điểm',1.5);
 }
 tick(dt:number){
  if(this.done||this.paused)return;
  try{
   this.elapsed+=dt;this.clock+=dt;
   if(this.clock>=2){
    this.clock-=2;advanceBook(this.book,this.book.now+1,()=>{});
   }
   if(this.current&&this.elapsed>60)throw Error('Không thể hoàn tất chặng '+this.title);
   if(!this.current||this.elapsed>=this.current.duration&&(!this.current.ready||this.current.ready())){
    const next=this.script.next();
    if(next.done){
     this.done=true;this.percent=100;
     this.points=wallet(this.book,this.owner).points;
     this.title='Hoàn tất · +'+this.points+' điểm Loyalty';
     return;
    }
    this.current=next.value;
    this.elapsed=0;
    this.cueIndex=this.step===this.current.step?this.cueIndex+1:0;
    this.step=this.current.step;this.title=this.current.title;
   }
   const portion=this.current.ready?this.elapsed/(this.elapsed+this.current.duration):this.elapsed/this.current.duration;
   const leg=Math.min(.999,(this.cueIndex+portion)/this.legSize);
   this.percent=Math.floor((this.step-1+leg)*100/this.total);
  }catch(err){
   this.error=err instanceof Error?err.message:'Không thể tiếp tục hành trình';
   this.done=true;this.title=this.error;
  }
 }
 cancel(){
  this.script.return();this.current=undefined;this.percent=0;this.done=true;
 }
}
