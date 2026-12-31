import {level,type XY} from './building';

const stages=['approach','scan','check','ramp','wait','open','load','close','ride','unload','delivered'] as const;
type Phase=typeof stages[number];
const seconds=[5,2,3,5,1,1,3,1,4,4,0];
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
// One consignment, a single shared staff lift. Movement pauses at a personal exclusion zone.
export class Delivery {
  index=0; elapsed=0; blocked=false;
  van=23;cart:XY=[14.6,-8.95];door=0;y=0;history:Phase[]=['approach'];
  get phase(){return stages[this.index];}
  get busy(){return this.index>=5&&this.index<10;}
  get active(){return this.phase!=='delivered';}
  get cabinOpen(){
    switch(this.phase){
      case 'open':return this.elapsed;
      case 'load':return 1;
      case 'close':return 1-this.elapsed;
      case 'unload':return Math.min(1,this.elapsed,4-this.elapsed);
      default:return 0;
    }
  }
  update(dt:number,guest:XY,available:boolean){
    if(!this.active)return;
    const n=this.index,elapsed=Math.min(seconds[n],this.elapsed+Math.min(dt,.1)),t=elapsed/seconds[n];
    const phase=this.phase;
    let [x,z]=this.cart;
    if(phase==='approach')this.van=lerp(23,15.8,1-(1-t)**2);
    if(phase==='scan')x=lerp(14.6,13.85,t);
    if(phase==='ramp')x=lerp(13.85,9.25,t);
    if(phase==='load')z=lerp(-8.95,-11.52,t);
    if(phase==='unload')z=lerp(-11.52,-8.85,Math.max(0,Math.min(1,(elapsed-1)/2)));
    this.blocked=(!available&&phase==='wait')||(n>=3&&n<=7&&Math.hypot(x-guest[0],z-guest[1])<1.1);
    if(this.blocked)return;
    this.cart=[x,z];
    this.elapsed=elapsed;
    if(phase==='check')this.door=Math.max(0,elapsed-2);
    if(phase==='wait')this.door=1-t;
    if(phase==='ride')this.y=lerp(0,level(2).elevation-level(1).elevation,t*t*(3-2*t));
    if(elapsed===seconds[n]){
      this.elapsed=0;
      this.index++;this.history.push(this.phase);
    }
  }
}
