import {contained,roomLevel,type Floor,type Rect,type XY} from './building';
import {adminOffice,departments,paRooms,spineSouth,spineNorth,spineZ} from './pa01';
import {wetWalk} from './wetPlan';
import {stageDecks} from './estate';
import {boardroom} from './executiveLayout';

export type Space={floor:Floor;name:string;rect:Rect;door:XY;obstacles:Rect[]};
function unit(floor:Floor,name:string,x:number,width:number,rear:boolean,obstacles:Rect[]=[],entry=x):Space{
 const edge=rear?spineNorth:spineSouth,d=rear?9.42:13.05;
 return {floor,name,rect:[x,edge+(rear?-1:1)*d/2,width,d],door:[entry,edge],obstacles};
}
export const facilities:Space[]=[
 ...([2,3] as const).map(f=>unit(f,'Trạm buồng phòng',9.75,6.1,false,
  [[9.75,4.54,5.2,1],[7.5,-.8,.8,6],[10.4,-2,2.85,1.1]])),
 unit(8,'Fitness',5.4125,4.925,false,[[4.2,-3.35,2,3],[4.39,.47,2.61,.77],[7.33,-4,.57,4]]),
 unit(8,'Spa',10.3375,4.925,false,[[9,-2.85,1.23,3.02],[11.67,-2.85,1.23,3.02],[9.03,.78,1.76,.62]]),
 unit(4,'Sky Bar',0,25.6,false,[[0,-2,9,1.1],[0,.4,8,1.4],...[-9,-5,5,9].map(x=>[x,3.73,3,2.4] as Rect)],6.45),
 unit(7,'Bếp soạn tiệc',-8.45,8.7,true,[[-9,-16,3.6,1.52],[-8.45,-19,7,.9],[-11.6,-15,1.2,3]]),
 unit(7,'Phòng cô dâu',.25,8.7,true,[[0,-18.6,5,1.8],[3.45,-15,1,4],[-2.7,-15,1.3,4]]),
 unit(6,'Chủ tịch Aurelia',-8.67,8.26,true,[[-8.6,-16,3,.95],[-8.6,-17.1,1,.85],[-5.62,-15,1.8,3.4]]),
];
export const spaces:Space[]=[
 ...facilities,...departments.map(o=>({...o,obstacles:[]})),
 {...adminOffice,name:'Trợ lý · Lưu trữ',obstacles:[]},
 {floor:6,name:'Phòng họp',rect:boardroom.bounds,door:[boardroom.door[0],boardroom.door[2]],obstacles:[]},
 ...[-1,1].map((s,i)=>unit(7,i?'Hải Đường':'Mộc Lan',s*5.78,11.56,false)),
 ...paRooms.map(r=>({...r,name:r.roomId,obstacles:[]}))
];
// Both camera probes and the plan use the openings in the rendered walls.
export function spinePartitions(floor:Floor):Rect[]{
 const walls:Rect[]=[];
 if(floor===7)for(const d of stageDecks)walls.push([d.x,d.back,d.width,.32]);
 for(const s of spaces){
  if(s.floor!==floor)continue;
  const banquet=floor===7&&s.door[1]===spineSouth;
  if(!banquet&&!facilities.includes(s))continue;
  const [cx,cz,w,d]=s.rect,[x,z]=s.door;
  for(const sign of [-1,1]){
   const end=cx+sign*w/2,start=x+sign*(banquet?1.25:1.16);
   walls.push([end,cz,.11,d],[(start+end)/2,z,Math.abs(start-end),.12]);
  }
 }
 return walls;
}
export const doorWaypoints=spaces.map(s=>({floor:s.floor,name:s.name,door:s.door,approach:[s.door[0],spineZ(s.floor)] as XY}));
export const roomCenters=spaces.map(s=>({floor:s.floor,name:s.name,center:[s.rect[0],s.rect[1]] as XY}));
export function facilityWalk(floor:Floor,x:number,z:number){
 if(floor===8&&x>=2.95&&z>=1.69)return wetWalk(floor,x,z);
 for(const space of facilities){
  if(space.floor!==floor||!contained(x,z,space.rect,.24))continue;
  const [u,v]=space.door;
  if(Math.abs(z-v)<.32)return Math.abs(x-u)<.86;
  return contained(x,z,space.rect,-.25)&&!space.obstacles.some(r=>contained(x,z,r,.24));
 }
 if(roomLevel(floor))return z>=spineNorth+.22&&z<=spineSouth-.22;
}
