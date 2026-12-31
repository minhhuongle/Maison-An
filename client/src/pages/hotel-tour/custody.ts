import {estateAt} from './estate';
import {mod} from './transit';

export const terms={fight:3,illegalTrade:5} as const;
export type Offence=keyof typeof terms;
export const dayLength=1440;
export const cells=[[-1.63,-2.06],[1.63,-2.06],[-1.63,-3.66],[1.63,-3.66],
  [-.61,-2.06],[.61,-2.06],[-.61,-3.66],[.61,-3.66]] as const;
// The scheduled patrol starts outside at the south entrance (CivicQuarter.Patrol).
// Never attach a room inferred from an unrelated reservation.
export const patrolMinute=22*60;
type Incident={guestId:number;incidentMinute:number;source:'southEntrance'|'wedding';roomCode:null};
export interface Case extends Incident {
  id:number;
  reason:Offence;
  at:number;
  admitted?:number;
  cellIndex?:number;
  until?:number;
}
type Event=Incident&{id:number;at:number;action:'Áp giải'|'Chờ tiếp nhận'|'Nhập trại'|'Mãn hạn';reason:Offence;cellIndex?:number};
export const daysLeft=(c:Case,now:number)=>c.until===undefined?undefined:Math.max(0,Math.ceil((c.until-now)/dayLength));

// A single chronological queue for the gate. Timestamps are absolute hotel
// minutes, so a seek can cross multiple admissions and expiries in one frame.
export class Custody {
  readonly occupied=Array<number|undefined>(cells.length).fill(undefined);
  readonly cases=new Map<number,Case>();
  readonly log:Event[]=[];
  readonly waiting:Case[]=[];
  private cooldown=new Map<number,number>();
  private gateFree=0;
  get availableFrom(){return this.gateFree;}
  private through=-1;
  private plannedDay=-1;
  private conflict=0;

  reset(){
    this.occupied.fill(undefined);this.cases.clear();this.waiting.length=0;
    this.log.length=0;this.cooldown.clear();this.gateFree=0;this.through=this.plannedDay=-1;
  }
  private record(c:Case,action:Event['action'],at:number){
    const {id,guestId,incidentMinute,source,roomCode,reason,cellIndex}=c;
    this.log.push({id,guestId,incidentMinute,source,roomCode,at,action,reason,cellIndex});
    if(this.log.length>96)this.log.shift();
  }
  leaving(id:number,now:number){
    const expires=this.cooldown.get(id);
    return expires!==undefined&&now<expires-120+8;
  }
  arrest(id:number,reason:Offence,at:number){
    if(this.cases.has(id)||at<(this.cooldown.get(id)??0))return false;
    const c:Case={id,reason,at,guestId:id,incidentMinute:at,roomCode:null,
      source:reason==='illegalTrade'?'southEntrance':'wedding'};
    this.cases.set(id,c);this.waiting.push(c);
    this.record(c,'Áp giải',at);
    return true;
  }
  settle(now:number){
    for(;;){
      let first:Case|undefined;
      for(const c of this.cases.values()){
        if(c.until!==undefined&&c.until<=now&&c.until<(first?.until??Infinity))first=c;
      }
      const next=this.waiting[0],slot=this.occupied.indexOf(undefined);
      const enter=next&&slot!==-1?Math.max(next.at+19,this.gateFree):Infinity;
      if(first&&first.until!<=enter){
        this.occupied[first.cellIndex!]=undefined;
        this.cases.delete(first.id);
        this.cooldown.set(first.id,first.until!+120);
        this.record(first,'Mãn hạn',first.until!);
        this.gateFree=Math.max(this.gateFree,first.until!+16);
      }else if(next&&enter<=now){
        this.waiting.shift();
        next.cellIndex=slot;this.occupied[slot]=next.id;
        next.admitted=enter;next.until=enter+terms[next.reason]*dayLength;
        this.gateFree=enter+9;this.record(next,'Nhập trại',enter);
      }else break;
    }
    for(const c of this.waiting){
      if(now>=c.at+19&&!this.log.some(e=>e.id===c.id&&e.at===c.at+19&&e.action==='Chờ tiếp nhận'))
        this.record(c,'Chờ tiếp nhận',c.at+19);
    }
  }
  sync(session:string,firstDay:number,now:number){
    const end=Math.floor(now);
    if(end===this.through)return;
    if(end<this.through)this.reset();
    // Six rotating pairs, bound to actual members of the visitor pool.
    for(let day=Math.max(firstDay,Math.floor(this.through/dayLength));day<=Math.floor(end/dayLength);day++){
      const midnight=day*dayLength;
      if(this.plannedDay!==day){
        this.conflict=estateAt(session,midnight).conflict;
        this.plannedDay=day;
      }
      for(const reason of ['fight','illegalTrade'] as const){
        const when=midnight+(reason==='fight'?this.conflict:patrolMinute);
        if(when<=this.through||when>end)continue;
        this.settle(when);
        this.arrest(2*mod(day,6)+(reason==='fight'?0:1),reason,when);
      }
    }
    this.settle(now);
    this.through=end;
  }
}
