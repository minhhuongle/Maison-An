import type {Estate,Season} from './estate';
import {level} from './building';
import {mod} from './transit';

export const ceremonies=['Kết hôn','Kỷ niệm','Trăng mật'] as const;
export type Ceremony=typeof ceremonies[number];
// One simulated minute takes two seconds at 1x. No wall-clock timeout.
export const showMinutes=10,showSeconds=2*showMinutes;
export const engagementTimes=[68,1260,1410] as const;
export const sparkColors=['#F43F5E','#F59E0B','#06B6D4','#A855F7','#22C55E'];
export function completed(d:Estate){
 return [...new Set(d.weddings.filter(w=>w.status==='Kết thúc'&&!w.affected&&w.penalty===0)
  .map(w=>w.couple.trim()).filter(s=>/^[^&]+\s&\s[^&]+$/u.test(s)))];
}
export const wish=(pair:string)=>'2 bạn '+pair.replace(/\s*&\s*/,' và ')+' trăm năm hạnh phúc';
export const springDance=(season:Season,estate?:Estate)=>season==='Xuân'||!!estate&&estate.minute<720&&estate.weddings.some(w=>w.start<720&&w.status==='Khai tiệc');
export const lionPosition=(sign:number,t:number)=>({x:sign*(1.93+.16*Math.sin(2*t)),z:13.58+.49*Math.sin(1.8*t+sign)});
type Booking={id:string;kind:Ceremony;minute:number;pair:string};
type Cue=Booking&{start:number};
// Per-Journey event log. Only completed weddings in this session can supply names.
// The presentation clock is independent of bookings and financial events.
export class Festival {
 private previous?:number;
 private window?:number;
 elapsed=0;
 tickScene(minute:number,preview:boolean,dt:number){
  const local=mod(minute,1440);
  const window=engagementTimes.find(t=>local>=t&&local<t+showMinutes);
  if(!moonUp(local)){
    this.window=undefined;this.stop();return;
  }
  if(this.cue?.id==='engagement'&&this.window!==window)this.stop();
  if(window!==this.window){
   this.window=window;
   if(window!==undefined&&!this.cue){
    this.launch({id:'engagement',kind:'Kết hôn',minute:window,pair:'AURELIA GRAND SAIGON'},0);
    this.elapsed=2*(local-window);
   }
  }
  if(!this.cue)return;
  const age=mod(local-this.cue.minute,1440);
  if(age>=showMinutes&&age<1439){this.stop();return}
  if(preview&&this.cue.id==='engagement')this.elapsed=Math.max(this.elapsed,age*2);
  this.elapsed+=Math.min(.75,Math.max(0,dt));
  if(this.elapsed>=showSeconds)this.stop();
 }
 seek(){this.window=undefined;this.stop()}
 private session='';
 private records:Booking[]=[];
 private serial=0;
 private listeners=new Set<()=>void>();
 private cue?:Cue;
 private revision=0;
 subscribe=(fn:()=>void)=>{this.listeners.add(fn);return ()=>{this.listeners.delete(fn)}};
 snapshot=()=>this.revision;
 private publish(){this.revision++;for(const fn of this.listeners)fn()}
 get active(){return this.cue}
 get bookings(){return this.records.filter(r=>r.minute<=(this.previous??-1))}
 stop=()=>{if(this.cue){this.cue=undefined;this.publish()}};
 reset(){
  this.elapsed=0;this.window=undefined;this.previous=undefined;this.records=[];this.session='';this.cue=undefined;this.publish();
 }
 finish(now:number){if(this.cue&&now-this.cue.start>=showSeconds)this.stop()}
 private launch(event:Booking,now:number){
  if(!moonUp(event.minute))return;
  this.elapsed=0;this.cue={...event,start:now};this.publish();
 }
 private pick(d:Estate,avoid?:string){
  const pool=completed(d),others=pool.filter(s=>s!==avoid);
  const list=others.length?others:pool;
  return list[Math.floor(Math.random()*list.length)];
 }
 anniversary(d:Estate,now:number){
  this.book('Kỷ niệm',d,now);
 }
 complete(kind:Ceremony,d:Estate,now:number){
  if(kind==='Kỷ niệm')return this.anniversary(d,now);
  this.book(kind,d,now);
 }
 private book(kind:Ceremony,d:Estate,now:number){
  if(this.previous===undefined)return;
  const pair=this.pick(d,this.cue?.pair);
  if(!pair)return;
  const record={kind,minute:this.previous,pair,id:'party-'+(++this.serial)};
  this.records.push(record);this.launch(record,now);
 }
 preview(d:Estate,now:number){
  const pair=this.pick(d,this.cue?.pair);
  if(pair)this.launch({id:'preview',minute:this.previous??0,pair,kind:this.cue?.kind??'Kết hôn'},now);
 }
 sync(id:string,minute:number,d:Estate,now:number){
  const day=Math.floor(minute/1440);
  if(id!==this.session||day!==Math.floor((this.previous??-1)/1440)){
   this.reset();this.session=id;
  }
  const prev=this.previous;this.previous=minute;
  if(!moonUp(minute))this.stop();
  if(prev===undefined||prev===minute)return;
  if(minute<prev){this.stop();return}
  if(moonUp(prev)!==moonUp(minute))this.stop();
  const crossed=(at:number)=>prev<at&&at<=minute;
  for(const w of d.weddings){
   const at=day*1440+w.end;
   if(w.status!=='Kết thúc'||!crossed(at)||w.affected)continue;
   const key='banquet-'+at;
   if(this.records.some(e=>e.id===key))continue;
   const pair=this.pick(d);
   if(pair)this.records.push({kind:'Kết hôn',id:key,minute:at,pair});
  }
  const event=this.records.filter(e=>crossed(e.minute)&&completed(d).includes(e.pair)).sort((a,b)=>a.minute-b.minute).pop();
  // A jump may cross a daytime banquet. Keep its original booking time
  // but start the visual cue at the actual night-time presentation minute.
  if(event&&moonUp(minute))this.launch({...event,minute},now);
 }
}

export const maxActiveGifts=3;
export const moonUp=(minute:number)=>mod(minute,1440)>=1080||mod(minute,1440)<330;
export function houseHeight(seed:number,close:boolean){
 return (close?2.5:4.1)+(seed*131%17)*(close?.28:.67);
}
export function neighbours(){
 const homes:{x:number;z:number;seed:number}[]=[];
 for(const sign of [-1,1]){
  for(let i=0;i<6;i++){
   homes.push({x:sign*(37+9*(i%2)),z:-26+i*7,seed:i+33+(sign+1)*3});
   homes.push({x:sign*54,z:-32+i*8,seed:i+13});
  }
  for(let i=0;i<5;i++)homes.push({x:sign*(11+i*10),z:-47,seed:i+18});
  for(let i=0;i<6;i++)homes.push({x:sign*(15+i*8),z:40+(i%2)*7,seed:i+41});
 }
 return homes;
}
const homes=neighbours().sort((a,b)=>Math.atan2(a.z+4,a.x)-Math.atan2(b.z+4,b.x));
export const deliveries=homes.map(({x,z,seed})=>({x,z,y:houseHeight(seed,true)-.96+.075}));
deliveries.splice(deliveries.findIndex(h=>h.x>0&&h.z>32),0,{x:10.7,z:-6.5,y:level(5).elevation+.12});
export const sleighY=42,leg=5;
export function sleighPose(seconds:number){
 const n=Math.floor(seconds/leg),u=mod(seconds,leg)/leg;
 const point=(k:number)=>deliveries[mod(n+k,deliveries.length)];
 const a=point(-1),b=point(0),c=point(1),d=point(2);
 function interpolate(k:'x'|'z'){
  const v=(c[k]-a[k])/2,w=(d[k]-b[k])/2,delta=c[k]-b[k];
  const p=3*delta-2*v-w,q=v+w-2*delta;
  return [b[k]+u*(v+u*(p+u*q)),v+u*(2*p+3*q*u)];
 }
 const [x,dx]=interpolate('x'),[z,dz]=interpolate('z');
 return {x,z,y:sleighY+1.45*Math.sin(2*Math.PI*u),yaw:Math.atan2(-dz,dx)};
}
export function giftAt(seconds:number,slot:number){
 const step=Math.floor(seconds/leg);
 const n=step-mod(step-slot,maxActiveGifts);
 const age=seconds-n*leg;
 const target=deliveries[mod(n,deliveries.length)];
 const y=sleighY-.48-4.905*age*age;
 if(age<0||age>=4||y<=target.y+.47)return;
 return {x:target.x,y,z:target.z,age,step:n};
}
