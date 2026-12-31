import {mod,terminals,type Hub} from './transit';
export type Station=Hub|'rail';
const carriers={
 rail:['Sài Gòn – Hà Nội','Sài Gòn – Đà Nẵng','Sài Gòn – Huế'],
 airport:['Vietnam Airlines','Bamboo Airways','Vietjet Air','Aurelia Air Charter'],
 marina:['Aurelia Yacht','Halong Star Ferry','Emerald Cruise'],
 coach:['Aurelia Express','Phương Trang Limousine','Hoàng Long Coach']
};
const routes=['Đà Lạt','Nha Trang','Cần Thơ'];
const statuses={
 rail:['ĐÃ VÀO GA','SOÁT VÉ','MỜI LÊN TÀU','ĐÃ RỜI GA'],
 airport:['ĐÃ HẠ CÁNH','ĐANG LÀM THỦ TỤC','MỜI LÊN MÁY BAY','ĐÃ CẤT CÁNH'],
 marina:['ĐANG CẬP BẾN','ĐANG CẬP BẾN','ĐÓN KHÁCH LÊN TÀU','ĐÃ RỜI BẾN'],
 coach:['ĐANG ĐÓN KHÁCH','ĐANG ĐÓN KHÁCH','CHUẨN BỊ XUẤT BẾN','ĐÃ XUẤT BẾN']
};
export const minuteText=(v:number)=>[Math.floor(mod(v,1440)/60),Math.floor(mod(v,60))].map(n=>String(n).padStart(2,'0')).join(':');
export const offset={rail:3,airport:6,marina:0,coach:12};
export function timetable(hub:Station,time:number){
 const phase=mod(time-offset[hub],18),arrival=Math.floor(time-phase+.00001);
 const serial=Math.floor((arrival-offset[hub])/18);
 const stage=phase<4?0:phase<7?1:phase<12?2:3;
 const rows=[0,1,2,3].map(i=>{
  const k=mod(serial+i,80),company=mod(k,carriers[hub].length);
  const operator=carriers[hub][company],id=mod(k,80);
  const code=hub==='rail'?'SE'+(2+id*2)+' · Ke 1':hub==='airport'?['VN','QH','VJ','MA'][company]+(210+id):
   hub==='marina'?'SG '+(170+id):routes[company]+' · 51B-'+(380+id)+'.26';
  return {operator,code,arrive:minuteText(arrival+18*i),depart:minuteText(arrival+18*i+12),status:i===0?statuses[hub][stage]:i===1&&hub==='airport'?statuses.airport[1]:'THEO LỊCH'};
 });
 return {phase,serial,stage,rows,count:2+mod(Math.floor(Math.sin(serial*741.9)*999),4)};
}
export function passengerAt(phase:number,i:number){
 const boarding=phase>=7;
 const u=(phase-(boarding?7:0)-i*.34)/2.58;
 return {visible:u>=0&&u<1,fromVehicle:boarding?1-u:u,boarding};
}
export function towPlane(time:number){
 const t=mod(time,1440),base=terminals.airport;
 const runway=base.x-57, parked=base.x-42;

 const clamp=(n:number)=>Math.min(1,Math.max(0,n));
 const ease=(n:number)=>clamp(n)**2*(3-2*clamp(n));
 const mix=(x:number,y:number,k:number)=>x+(y-x)*k;
 function path(m:number){
  const a=(m-490)*Math.PI/15;
  if(m<480||m>=1090)return [parked,.14,base.z+50];
  if(m<482)return [mix(parked,runway,ease((m-480)/2)),.14,base.z+50];
  if(m<485)return [runway,.14+ease((m-483)/2)*24,base.z+50-100*((m-482)/3)**2];
  if(m<490){
   const k=(m-485)/5;
   return [mix(runway,-32,ease(k)),mix(24.14,46,ease(k)),mix(base.z-50,-9,k)-41*Math.sin(Math.PI*k)];
  }
  if(m<1080)return [-32*Math.cos(a),46+1.4*Math.sin(2*a),-9+32*Math.sin(a)];
  if(m<1085){
   const k=(m-1080)/5;
   return [mix(16,runway,ease(k))-22*Math.sin(Math.PI*k),mix(46+1.4*Math.sin(2*Math.PI*590/15),24.14,ease(k)),mix(-9+32*Math.sin(Math.PI*590/15),base.z-50,ease(k))-17*Math.sin(2*Math.PI*k)];
  }
  if(m<1088)return [runway,.14+24*ease((1087-m)/2),base.z-50+100*(1-((1088-m)/3)**2)];
  return [mix(runway,parked,ease((m-1088)/2)),.14,base.z+50];
 }
 const [x,y,z]=path(t),[xx,,zz]=path(t+.001),active=t>=480&&t<1090;
 return {x,y,z,yaw:active?Math.atan2(-(zz-z),xx-x):Math.PI,active,
  spread:Math.min(ease((t-484)/3),ease((1086-t)/4)),
  state:t<480||t>=1090?'parked':t<490?'departing':t<1080?'orbit':'returning'};
}

// Clear adjacent stands before taxiing. The gap separates two different services.
export function vehicleTrip(hub:Hub,phase:number){
 const air=hub==='airport',water=hub==='marina';
 const berth=air?-29:water?-40:-23;
 const lane=air?-57:water?-57:-30.4;
 const elapsed=phase<12?0:phase-12;
 const away=elapsed>3?6-elapsed:elapsed;
 const u=Math.min(1,away/1.38);
 const depth=u*u*(3-2*u);
 const along=Math.max(0,(away-1.38)/1.62);
 const x=(elapsed>3?-1:1)*along*along*(air?151:water?167:54);
 const y=air?Math.max(0,(Math.abs(x)-54)*.32):0;
 const heading=(elapsed>3?-1:1)*Math.sin(Math.PI*u)*Math.PI*.5;
 return {x,y,z:berth+(lane-berth)*depth,visible:away<2.99,heading,tilt:air?Math.min(.16,y*.05):0};
}

// Half a 30-minute orbit. Stagger the two taxi runs and use separate stands.
export const phaseOffset=15;
export function bannerFlight(time:number,lane:0|1){
 const t=mod(time,1440)+phaseOffset*lane,pose=towPlane(t);
 if(lane){
  const parking=Math.min(1,Math.max(0,(485-t)/3,(t-1085)/3));
  pose.z+=20*parking;
 }
 return pose;
}
