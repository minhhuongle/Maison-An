import assert from 'node:assert/strict';
import {Journey} from '../src/pages/hotel-tour/journey';
import {StayTour,type Trip} from '../src/pages/hotel-tour/commerce/stayTour';
const w=new Journey();
function launch(trip:Trip,rate:number){
 const run=new StayTour(w,trip,20222,'visitor');
 w.startTour(run);w.visitRate=rate;
 return run;
}
for(const trip of ['reserved','walk','roof'] as const)for(const speed of [3,2,1]){
 const run=launch(trip,speed);
 let last='',time=0,percent=0,swam=false,rest=false,tray=false,tea=false;
 const seen=new Set<number>();
 while(!run.done&&time<250){
  w.update(1/30);time+=1/30;
  const s=w.get();
  if(speed===1&&s.phone&&s.camera!=='overview')w.view('overview');
  if(run.title!==last){
   if(speed===3)console.log(time.toFixed(1),run.title,s.stage,s.panel,w.actor.at);
   last=run.title;
  }
  if(time>2&&!seen.size){
   w.pauseTour();const save=JSON.stringify([w.get(),run.percent,w.actor,w.seconds,run.book.now]);
   for(let i=0;i<120;i++)w.update(.05);
   assert.equal(JSON.stringify([w.get(),run.percent,w.actor,w.seconds,run.book.now]),save);w.pauseTour();
  }
  if(time>2)seen.add(run.step);
  swam||=s.water;rest||=s.pose==='rest';tea||=s.pose==='tea-sip';tray||=!!s.tray;
  assert([...w.actor.at,w.actor.y,w.actor.look,run.percent].every(Number.isFinite));
  assert(run.percent>=percent);percent=run.percent;
 }
 if(run.error)console.log(w.get(),w.actor);
 assert.equal(run.error,'');
 assert.equal(run.percent,100);assert.equal(seen.size,run.total);
 assert.equal(swam,trip!=='walk');assert.equal(tea,trip!=='walk');
 assert.equal(rest,trip!=='roof');assert.equal(tray,trip!=='roof');
 if(trip!=='roof')assert(run.folio?.invoice&&!w.get().keycard);
 assert(run.points>0);
 console.log('PASS',trip,speed,time.toFixed(2),run.points);
 w.stopTour();assert.equal(run.percent,0);assert(!w.tour);
}

for(const trip of ['reserved','roof'] as const){
 w.season='Đông';
 const winter=launch(trip,3);
 let tea=false;
 for(let i=0;i<3200&&!winter.done;i++){
  w.update(.04);assert(!w.get().water);tea||=w.get().pose==='tea-sip';
 }
 assert.equal(winter.error,'');assert(winter.done&&tea);
 console.log('PASS winter',trip);
}
for(const event of ['reset','director','dispose','stop'] as const){
 w.season='Hạ';
 const run=launch('reserved',2);
 for(let i=0;i<3500&&!w.get().water;i++)w.update(.035);
 assert(w.get().water);
 if(event==='reset')w.reset();
 if(event==='director')w.startDirector();
 if(event==='dispose')w.dispose();
 if(event==='stop')w.stopTour();
 assert(!w.tour&&run.percent===0&&!w.get().water);
 const now=run.book.now;
 for(let i=0;i<400;i++)w.update(.04);
 assert.equal(run.book.now,now);assert(!w.get().teaOrder&&!w.get().water);
 console.log('PASS cancellation',event);
 w.reset();
}
