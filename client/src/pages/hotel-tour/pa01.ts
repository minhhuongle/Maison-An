import {PLAN_BOUNDS as bounds,storyBuilding,roomFloors,physicalFloor,contained, type Floor, type Rect, type XY} from './building';

// Metres in local X (east) and Z (south). Rendering, routing and camera use these same boundaries.
export const spineZ=(floor:Floor)=>floor===1?storyBuilding.lift.hall[1]:-9;
export const departments = [
  ['Buồng phòng','A37','Xe vải và khăn sạch'],['Kỹ thuật & kho','A61','Bàn sửa chữa'],
  ['Bếp & F&B','A43','Bàn sơ chế'],['An ninh','A64','Màn hình an ninh'],
  ['Kế toán','A07','Sổ đối soát'],['Nhân sự','A25','Bảng ca'],['Kinh doanh','A16','Báo giá'],['Marketing','A19','Mẫu truyền thông']
].map(([name,owner,work],i)=>{
  const side=i<4?1:-1,x=-10.6+i%4*4.4-(i%4===3?.58:0),edge=spineZ(1)-side*1.05;
  const back=side===1?-19.25:-4.96,z=(edge+back)/2,d=Math.abs(edge-back);
  return office(i,name,owner,work,x,z,side,i%4===3?3.24:4.4,d,1);
});
function office(index:number,name:string,owner:string,work:string,x:number,z:number,side:number,w:number,d:number,floor:Floor){
  const scale=w/7.2,compact=d<4;
  const restZ=z-side*(d/2-.48);
  const benches:Rect[]=compact?[]:[[x-2.01*scale,restZ,1.61*scale,.53],[x+1.96*scale,restZ,2.05*scale,.53]];
  const stations=[0,1,2,3,4].map(slot=>{
    const cx=slot===4?x:x+(slot%2?1:-1)*1.93*scale;
    const cz=compact?z+d/2-(slot>=2&&slot!==4?2.54:1.1):z-side*(slot===4?d/2-1.18:slot<2?-1.56:.42);
    const desk:Rect=[cx,cz,(slot===4?1.76:1.43)*scale,.59];
    const seat:XY=index===0
      ?[x+[-.88,.88,-.88,.88,0][slot],z+[-.5,-.5,1.65,1.65,.55][slot]]
      :[cx,cz-side*.65];
    const rest:XY=compact||index===0?seat:[x+[-2.72,2.72,-1.43,1.43,0][slot]*scale,restZ];
    const aisle=x+(slot%2?1:-1)*3.12*scale;
    const lunch:XY[]=compact||index===0||slot===4?[seat,rest]:[seat,[aisle,seat[1]],[aisle,restZ+side*.71],[rest[0],restZ+side*.71],rest];
    // The aisle and PA01 seat centres are fixed. Desk and upper body share their slight toe-in.
    const yaw=(side===1?0:Math.PI)+(slot===4?0:(slot%2?-1:1)*side*.125);
    return {slot,yaw,desk,seat,chair:[...seat,.52,.52] as Rect,rest,lunch};
  });
  return {index,name,owner,work,x,z,side,w,d,floor,stations,benches,desk:stations[4].desk,
    rect:[x,z,w,d] as Rect,approach:[x,z+side*.48] as XY,door:[x,z+side*d/2] as XY};
}
export const adminOffice=office(8,'Trợ lý · Lưu trữ','A03','Điều hành',.1,-15.06,1,8.8,9,6);
export const offices=[...departments,adminOffice];
// The two outer aisles have staggered departures. Return in reverse order,
// using the same waypoints even if the user changes floor or reloads mid-route.
export function lunchPosition(room:number,slot:number,minute:number){
  const route=offices[room].stations[slot].lunch;
  const offset=slot<2?3:slot===4?1:0;
  const progress=Math.min(route.length-1,Math.max(0,Math.min(minute-720,810-minute)-offset));
  const i=Math.floor(progress),a=route[i],b=route[i+1]??a;
  return {x:a[0]+(b[0]-a[0])*(progress-i),z:a[1]+(b[1]-a[1])*(progress-i),
    walking:progress>0&&progress<route.length-1,resting:progress===route.length-1};
}
export const staffBlock:Rect=[-4,-12.1,17.6,14.3];
export const rearWalls:Rect[]=[
  [-4,-4.96,17.6,.18],
  ...[departments[3],departments[7]].map(r=>[r.x+r.w/2,r.z,.16,r.d] as Rect),
  [staffBlock[0],staffBlock[1]-staffBlock[3]/2,staffBlock[2],.14],[-12.8,-12.1,.12,14.4],

  ...departments.flatMap(({x,z,door,w,d})=>[
    [x-w/2,z,.12,d],[x-(w+1.36)/4,door[1],(w-1.36)/2,.14],[x+(w+1.36)/4,door[1],(w-1.36)/2,.14]
  ] as Rect[])
];
export const rearFixtures=departments.flatMap(r=>r.index===0?[[-10.6,-17.65,2.62,.76],[-12.32,-16.2,.67,5],[-8.88,-16.2,.67,5],[-10.6,-18.7,3.8,.64]] as Rect[]:[...r.benches,...r.stations.flatMap(a=>[a.desk,a.chair])]);
export function rearWalkable(x:number,z:number,staff:boolean){
  if(x< -12.46||x>12.8||z< -18.95||(!staff&&(z< -5.22||x< -10.22))||
     (z< -13.42&&x>6.94)||(z> -5.22&&x< -10.22))return false;
  return !rearWalls.some(w=>contained(x,z,w,.215))&&!rearFixtures.some(w=>contained(x,z,w,.21));
}
export const passage=(x:number,z:number)=>x>7.96&&x<10.4&&z< -3.7&&z> -10.55;

// The lift hall faces this axis. The ground-floor service corridor continues west
// alongside the rear of the reception area.
const coreWest=4.8;
export const coreExclusionZone:Rect=[(coreWest+bounds.east)/2,(bounds.back-10.4)/2,bounds.east-coreWest,-10.4-bounds.back];
export const spineNorth=-10.56,spineSouth=-7.44;
export const paRooms=roomFloors.flatMap((floor,i)=>{
 // T7 keeps the entire south wing for Sky Bar. All five suite entrances
 // stay on the north side of the same straight axis, west of both lifts.
 const count=floor===4?5:floor===8?3:4;
 return Array.from({length:count+(floor===4?0:3)},(_,j)=>{
  const upper=j<count,side=upper?-1:1,width=upper?(coreWest-.2-(bounds.west+.4))/count:floor===8?5.25:6.5;
  const x=bounds.west+.4+width*((upper?j:2-(j-count))+.5);
  const depth=upper?9.42:13.05,edge=upper?spineNorth:spineSouth;
  const roomId=physicalFloor[floor]+String(j+1).padStart(2,'0');
  return {floor,roomId,bed:i<2&&(j===1||j===3||j===5)?'Twin':'King',side,x,width,
    door:[x,edge] as XY,approach:[x,edge-side*.87] as XY,
    rect:[x,edge+side*depth/2,width,depth] as Rect,fixtureId:(item:string)=>roomId+':'+item,
    lounge:true,dining:i===3,vip:j===6,bath:true};
 });
});
export function hallWalls(floor:Floor):Rect[]{
 return paRooms.filter(room=>room.floor===floor).flatMap(r=>[
   ...[-1,1].map(k=>[r.x+k*(r.width+1.15)/4,r.door[1],(r.width-1.15)/2,.14] as Rect),
   [r.x-r.width/2,r.rect[1],.09,r.rect[3]] as Rect
 ]);
}
export const roomById=(id:string)=>paRooms.find(r=>r.roomId===id);
