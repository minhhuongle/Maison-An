import type { XY } from './building';
import { boardroom, executiveRooms } from './executiveLayout';

// A leaf extends along its local +X axis. Picking, geometry and the sweep use this same pivot.
export type Leaf = { pivot:XY; width:number; yaw:number; rotation:number };
export type DoorPhase='CLOSED'|'OPENING'|'OPEN'|'CLOSING';
export const AUTO_CLOSE_MS=30_000;
export const facingLeaf:Leaf={pivot:[-2.63,3.39],width:1.16,yaw:0,rotation:-1.52};
export const suiteLeaf:Leaf={pivot:[-2.66,1.179],width:1.22,yaw:0,rotation:1.52};
export const boardLeaves:Leaf[]=([-1,1] as const).map(side=>({
  pivot:[boardroom.door[0]+side*boardroom.doorSpan/2,boardroom.door[2]],
  width:boardroom.doorSpan/2,yaw:side>0?Math.PI:0,rotation:side*1.54,
}));
export const officeDoors=executiveRooms.filter(r=>r.id!=='reception').map(room=>{
  const [x,z]=room.open, side=x<room.rect[0];
  const leaf:Leaf=side ? {pivot:[x,z-.49],width:.98,yaw:-Math.PI/2,rotation:1.54} :
    {pivot:[x-.47,z],width:.94,yaw:0,rotation:1.54};
  return {room,leaf,side,id:`mg-office-${room.id}` as const};
});

export class DoorMotor {
  private travel=0;
  private delay?:number;
  private crossed=false;
  phase:DoorPhase='CLOSED';
  constructor(readonly leaves:readonly Leaf[],readonly autoCloseDelay=1.75) {}
  get open(){return this.phase==='OPEN';}
  get opening(){return this.phase==='OPENING';}
  get fraction(){const t=this.travel;return t*t*(3-2*t);}
  angle(leaf:Leaf){return leaf.yaw+leaf.rotation*this.fraction;}
  reset(){this.travel=0;this.phase='CLOSED';this.delay=undefined;this.crossed=false;}
  request(open:boolean){
    this.delay=undefined;this.crossed=false;
    this.phase=open?(this.travel===1?'OPEN':'OPENING'):(this.travel===0?'CLOSED':'CLOSING');
  }
  toggle(){this.request(!(this.open||this.opening));}
  // This clock measures visible scene time, independently from the capped physics step.
  monitorBoardroom(delta:number,occupants:readonly XY[]){
    if(!this.open)return;
    this.delay=Math.max(0,(this.delay??AUTO_CLOSE_MS/1000)-Math.max(0,delta));
    if(this.delay>0)return;
    const [x,,z]=boardroom.door;
    if(occupants.some(([px,pz])=>pz>z-.38&&pz<z+1.23&&Math.abs(px-x)<boardroom.doorSpan/2+.28))return;
    this.request(false);
  }
  // Keep the room open until a genuine inward crossing clears the leaf. Moving back cancels the countdown.
  monitorGuest(before:XY,after:XY,dt:number){
    if(!this.open)return;
    const z=suiteLeaf.pivot[1];
    if(before[1]>=z&&after[1]<z&&Math.abs(after[0]+2.05)<.7)this.crossed=true;
    if(after[1]>=z)this.crossed=false;
    if(!this.crossed||after[1]>z-.45){this.delay=undefined;return;}
    this.delay=(this.delay??this.autoCloseDelay)-dt;
    if(this.delay<=0)this.request(false);
  }
  touches(x:number,z:number,radius=.24){
    return this.leaves.some(leaf=>{
      const dx=x-leaf.pivot[0],dz=z-leaf.pivot[1];
      if(Math.max(Math.abs(dx),Math.abs(dz))>leaf.width+radius)return false;
      const yaw=this.angle(leaf),ux=Math.cos(yaw),uz=-Math.sin(yaw);
      const offset=Math.min(leaf.width,Math.max(0,dx*ux+dz*uz));
      return (dx-offset*ux)**2+(dz-offset*uz)**2<radius**2;
    });
  }
  update(dt:number,obstacles:readonly XY[]){
    if(this.phase==='CLOSED'||this.open)return;
    const sign=this.opening?1:-1;
    // Split long frames so a thin leaf cannot jump through a standing guest.
    for(let remain=Math.min(dt,.18);remain>0;remain-=.025){
      const before=this.travel;
      this.travel=Math.min(1,Math.max(0,before+sign*Math.min(.025,remain)/.42));
      if(obstacles.some(([x,z])=>this.touches(x,z,.235))){
        this.travel=before;this.request(sign<0);return;
      }
      if(this.travel===0||this.travel===1){this.phase=this.travel===0?'CLOSED':'OPEN';return;}
    }
  }
}
