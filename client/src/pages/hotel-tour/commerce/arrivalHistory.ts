import type {ArrivalDesk,Visit} from './arrivals';
import type {Book} from './ledger';

// Visual data only. Never replay book commands, messages or report triggers.
// Save changes at decision boundaries, including those crossed by a batch seek.
type Frame = Pick<ArrivalDesk,'guests'|'bells'|'cleaning'|'motorcade'|'transfers'>;
export function captureFrame(d:ArrivalDesk):Frame {
 const copy=(v:Visit)=>({...v,rest:v.rest&&{...v.rest},excursion:v.excursion&&{...v.excursion}});
 return {guests:d.guests?.map(copy),bells:d.bells?.map(copy),cleaning:d.cleaning&&copy(d.cleaning),
  motorcade:d.motorcade?.map(t=>({...t})),transfers:d.transfers?.map(t=>({...t}))};
}
export class ArrivalHistory {
 private frames=new Map<number,Frame>();
 private scope='';
 record(book:Book,batch:Map<number,Frame>){
  const day=Math.floor(book.now/1440)*1440,scope=book.id+'/'+day;
  if(scope!==this.scope){this.frames.clear();this.scope=scope;}
  for(const [at,frame] of batch)if(at>=day&&at<day+1440)this.frames.set(at,frame);
  if(book.arrivals)this.frames.set(book.now,captureFrame(book.arrivals));
 }
 at(book:Book|undefined,minute?:number){
  if(!book||minute===undefined)return book;
  const day=Math.floor(book.now/1440)*1440;
  const now=day+Math.floor(minute);
  if(now===book.now)return book;
  if(!Number.isFinite(now)||now<day||now>book.now||this.scope!==book.id+'/'+day)return;
  // A moment before the first observation has no trustworthy guest data.
  for(let at=now;at>=day;at--){
   const frame=this.frames.get(at);
   if(frame)return {now,arrivals:frame};
  }
 }
}
export const arrivalHistory=new ArrivalHistory();
