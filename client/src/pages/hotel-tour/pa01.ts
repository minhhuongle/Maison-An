import {contained, type Floor, type Rect, type XY} from './building';

// Metres in local X (east) and Z (south). Rendering, routing and camera use these same boundaries.
export const departments = [
  ['Buồng phòng','A37','Xe vải và khăn sạch'],['Kỹ thuật & kho','A61','Bàn sửa chữa'],
  ['Bếp & F&B','A43','Bàn sơ chế'],['An ninh','A64','Màn hình an ninh'],
  ['Kế toán','A07','Sổ đối soát'],['Nhân sự','A25','Bảng ca'],['Kinh doanh','A16','Báo giá'],['Marketing','A19','Mẫu truyền thông']
].map(([name,owner,work],i)=>{
  const side=i<4?1:-1,x=-20+i%4*7.2,z=-12.15-side*4.1;
  return office(i,name,owner,work,x,z,side,7.2,6,1);
});
function office(index:number,name:string,owner:string,work:string,x:number,z:number,side:number,w:number,d:number,floor:Floor){
  const restZ=z-side*(d/2-.48);
  const benches:Rect[]=[[x-2.01,restZ,1.61,.53],[x+1.96,restZ,2.05,.53]];
  const stations=[0,1,2,3,4].map(slot=>{
    const cx=slot===4?x:x+(slot%2?1:-1)*1.93;
    const cz=z-side*(slot===4?d/2-1.18:slot<2?-1.56:.42);
    const desk:Rect=[cx,cz,slot===4?1.76:1.43,.59];
    const seat:XY=[cx,cz-side*.65];
    const rest:XY=[x+[-2.4,2.64,-1.63,1.95,1.27][slot],restZ];
    const aisle=x+(slot%2?1:-1)*3.09;
    const lunch:XY[]=slot===4?[seat,rest]:[seat,[aisle,seat[1]],[aisle,restZ+side*.71],[rest[0],restZ+side*.71],rest];
    // The aisle and PA01 seat centres are fixed. Desk and upper body share their slight toe-in.
    const yaw=(side===1?0:Math.PI)+(slot===4?0:(slot%2?-1:1)*side*.125);
    return {slot,yaw,desk,seat,chair:[...seat,.52,.52] as Rect,rest,lunch};
  });
  return {index,name,owner,work,x,z,side,w,d,floor,stations,benches,desk:stations[4].desk,
    rect:[x,z,w,d] as Rect,approach:[x,z+side*.48] as XY,door:[x,z+side*d/2] as XY};
}
export const adminOffice=office(8,'Hành chính','A03','Điều hành',5.84,6.2,-1,8,8.32,6);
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
export const staffBlock:Rect=[-8.2,-12.1,30.8,14.3];
export const rearWalls:Rect[]=[
  [-9.35,-4.96,28.5,.18],[8.83,-4.92,3.78,.18],
  [6.97,-5.17,.17,.51],[7.27,-11.9,.16,3.5],[7.27,-7.6,.16,.79],
  [staffBlock[0],staffBlock[1]-staffBlock[3]/2,staffBlock[2],.14],[-23.6,-12.1,.12,14.4],[10.6,-6.38,.16,3.1],[10.6,-11.82,.16,3.75],
  [7.2,-16.4,.16,5.78],[8.93,-13.64,3.45,.18],
  ...departments.flatMap(({x,z,door,w,d})=>[
    [x-w/2,z,.12,d],[x-(w+1.36)/4,door[1],(w-1.36)/2,.14],[x+(w+1.36)/4,door[1],(w-1.36)/2,.14]
  ] as Rect[]),[5.2,-15.97,.12,6.56],[5.2,-8.05,.12,6.06]
];
export const rearFixtures=departments.flatMap(r=>[...r.benches,...r.stations.flatMap(a=>[a.desk,a.chair])]);
export function rearWalkable(x:number,z:number,staff:boolean){
  if(x< -23.27||x>10.28||z< -18.95||(!staff&&(z< -5.22||x< -10.22))||
     (z< -13.42&&x>6.94)||(z> -5.22&&x< -10.22))return false;
  return !rearWalls.some(w=>contained(x,z,w,.215))&&!rearFixtures.some(w=>contained(x,z,w,.21));
}
export const linkWalls:Rect[]=[[7.62,-8.1,.18,5.38],[10.72,-8.1,.18,5.38]];
export const passage=(x:number,z:number)=>x>7.96&&x<10.4&&z< -3.7&&z> -10.55;
const beds=[['King','Twin','Twin','King','King','Twin','Twin','King','King','Twin'],
  ['King','King','King','Twin','King','King','King','King'],Array<string>(6).fill('King')];
// The occupancy history used in management analytics has its own independent inventory.
export const paRooms=beds.flatMap((types,i)=>types.map((bed,j)=>{
  const floor=(i+2) as Floor, roomId=String((i+3)*100+j+1), side=j%2===0?1:-1;
  const width=14.3/(types.length/2),x=-6.65+width*(Math.floor(j/2)+.5);
  return {floor,roomId,bed,side,x,width,door:[x,side*1.12] as XY,approach:[x,side*.42] as XY,
    rect:[x,side*3.44,width,4.64] as Rect, fixtureId:(item:string)=>roomId+':'+item,
    lounge:['405','407','501','505'].includes(roomId),dining:['407','501','505'].includes(roomId),bath:roomId==='305'||i>0};
}));
export function hallWalls(floor:Floor):Rect[]{
  return paRooms.filter(room=>room.floor===floor).flatMap(r=>[
    [r.x,r.door[1],r.width,.14] as Rect,
    [r.x-r.width/2,r.rect[1],.09,r.rect[3]] as Rect
  ]);
}
export const roomById=(id:string)=>paRooms.find(r=>r.roomId===id);
