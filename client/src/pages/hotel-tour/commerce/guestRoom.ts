import {backDepth,guestScale,hairDepth,headDistance,pelvisHeight,type Motion} from '../animation';
import {roomById} from '../pa01';
import type {XY} from '../building';
import type {Visit} from './arrivals';

// Local metres relative to the PA01 floor group. Match GuestFloor.furnish's mattress and desk stool.
export function restPoint(v:Visit){
 const room=roomById(v.room??'');
 if(!room||!v.rest)return;
 const {x,door,side,rect,width,lounge}=room;
 if(v.rest.bed===undefined)return {
  at:[x-width/2+.93,door[1]+side*.8] as XY,y:.23+.44/2-(pelvisHeight-.075)*guestScale,
  yaw:-Math.PI/2,bed:false,support:0
 };
 const offset=room.bed==='Twin'?(v.rest.bed===0?-.614:.614):lounge?-.35:0;
 const center=door[1]+side*(rect[3]-1.53);
 const surface=.45+.26/2;
 const pillow=.65+.15/2;
 return {
  at:[x+offset,center+side*(.75-headDistance*guestScale)] as XY,
  y:surface+(backDepth-pelvisHeight)*guestScale,
  yaw:side===1?Math.PI:0,bed:true,support:(pillow-surface)/guestScale+hairDepth-backDepth+.035
 };
}

export function roomMotion(bed:boolean,amount:number,leaving:boolean):Motion{
 const progress=leaving?1-amount:amount;
 if(!bed)return {state:amount===1?'SITTING':leaving?'STAND_UP':'SIT_DOWN',seat:'stool',progress};
 return {state:amount===1?'SLEEPING':leaving?'WAKE_UP':'LIE_DOWN',progress};
}
