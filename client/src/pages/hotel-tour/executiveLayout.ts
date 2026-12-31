import { FLOOR_CONFIG, contained, executiveFloor, level, storyBuilding, type Floor, type Rect, type XY, type XYZ } from './building';

import {passage,adminOffice} from './pa01';
export type StaffRole = 'STAFF' | 'DEPARTMENT_MANAGER' | 'GENERAL_MANAGER' | 'AUTHORIZED_EXECUTIVE';
const internalRoles = new Set<StaffRole>(['STAFF','DEPARTMENT_MANAGER','GENERAL_MANAGER','AUTHORIZED_EXECUTIVE']);
export const staffDestinations = FLOOR_CONFIG.map(r=>r.id);
export type StaffFloor = typeof staffDestinations[number];
export const canUseStaffLift = (role: unknown, floor: Floor) =>
  typeof role === 'string' && internalRoles.has(role as StaffRole) && staffDestinations.some(id => id === floor);
export type StaffPhase = 'IDLE' | 'CALLED' | 'ARRIVING' | 'OPENING' | 'OPEN' | 'BOARDING' | 'CLOSING' | 'MOVING' | 'ARRIVED' | 'EXITING' | 'RELEASE';
export const staffLift = storyBuilding.staffLift;
export const serviceStair:Rect = [4.17,-5.65,1.28,2.13];
export const liftCrewSize=4;
export const liftCrewTrip=8.8;
export function crewTrip(index:number,clock:number) {
  return clock-Math.floor(index/liftCrewSize)*liftCrewTrip;
}

export const boardroom = {
  bounds: [-3.36,-2.76,14.2,9.34] as Rect,
  height:4.5,
  door: [1.13,1.12,-7.39] as XYZ,
  doorHall: [1.13,-8.38] as XY,
  doorInside: [1.13,-5.92] as XY,
  doorSpan: 2.18,
  table: [-3.55,-2.85,8.2,2.68] as Rect,
  screen: [-10.19,2.57,-2.85] as XYZ,
  screenSize: [4.65,2.59] as XY,
  presentation: [-8.85,-2.85] as XY,
  windowWall: -7.39,
  windowCenters: [-8.18,-5.78,-3.38,-.98],
  planters: [[-9.64,.10,-6.57],[2.87,.10,-6.63]] as XYZ[],
  pendants: [-6.14,-3.62,-1.1],
  oldArea: 4.47 * 3.21,
};

export type Volume = { id: string; rect: Rect; min: number; max: number };
const volume = (id: string, rect: Rect, min=0, max=boardroom.height): Volume => ({id,rect,min,max});
export const executiveRooms:ReadonlyArray<{id:string;vi:string;en:string;rect:Rect;open:XY;fixture:Rect}>=[
  {id:'admin',vi:'Trợ lý · Lưu trữ',en:'Administration',rect:adminOffice.rect,open:adminOffice.door,fixture:adminOffice.desk},
];

function officeWalls() {
  return executiveRooms.flatMap(room => {
    const [x,z,w,d] = room.rect, [dx] = room.open;
    const end = (id: string, cx: number, cz: number, width: number, depth: number) =>
      volume(room.id+'-'+id,[cx,cz,width,depth],0,2.82);
    const gaps = dx < x
      ? [end('return-a',dx,z-(d+.98)/4,.12,(d-.98)/2),end('return-b',dx,z+(d+.98)/4,.12,(d-.98)/2),
        end('back',x+w/2,z,.12,d),end('north',x,z-d/2,w,.12),end('south',x,z+d/2,w,.12)]
      : [end('return-a',x-(w+.94)/4,z-d/2,(w-.94)/2,.12),end('return-b',x+(w+.94)/4,z-d/2,(w-.94)/2,.12),
        end('back',x,z+d/2,w,.12),end('east',x+w/2,z,.12,d),end('west',x-w/2,z,.12,d)];
    if(room.id === 'reception') return [end('back',x,z-d/2,w,.12)];
    if(room.id==='admin')return gaps.map(v=>({...v,rect:[v.rect[0],2*z-v.rect[1],v.rect[2],v.rect[3]] as Rect}));
    return gaps;
  });
}

export type Seat = { id:string; agent?:string; anchor:XYZ; approach:XY; exit:XY; yaw:number; standing:XY; speaking:XYZ; clearance:number; bounds:Rect };
function seat(id:string,x:number,z:number,yaw:number,agent?:string):Seat {
  const back:XY=[x-Math.sin(yaw)*.86,z-Math.cos(yaw)*.86];
  return {id,agent,anchor:[x,.48,z],approach:back,exit:[...back],yaw,standing:back,
    speaking:[back[0],1.43,back[1]],clearance:.86,bounds:[x,z,.57,.60]};
}
export const gmSeat = seat('GM',1.38,-2.85,-Math.PI/2);
export const seats: Seat[] = [
  gmSeat,
  ...[-1,1].flatMap((side,row) => Array.from({length:6},(_,i) => seat(
    (row ? 'S' : 'N')+(i+1),-7.02+i*1.37,-2.85+side*2.05,side < 0 ? 0 : Math.PI,
    'SIM-H'+(row*6+i+1),
  ))),
  seat('W1',-8.35,-4.99,Math.PI/2), seat('W2',-8.35,-1.68,Math.PI/2),
  seat('E1',1.32,-4.18,-Math.PI/2),
];
export const deskItems = {
  'mg-desk': [.42,1.005,-2.87] as XYZ, 'mg-document':[.05,.85,-2.37] as XYZ,
  'mg-tablet':[.58,.89,-2.32] as XYZ, 'mg-mic':[.10,1.12,-3.28] as XYZ,
  'mg-remote':[.55,.87,-3.48] as XYZ, 'mg-phone':[.31,.86,-3.61] as XYZ,
};
export const pantryApproach: XY = [-7.12,4.16];
export const executiveWaypoints: XY[] = [staffLift.hall,[9.25,-9],[5.43,-9],[1.13,-9],boardroom.doorHall,
  boardroom.doorInside,[2.54,.65],[2.54,-5.87],[-9.96,-5.87],[-9.96,.63],[-.25,.63],[5.43,2.65],[-9.64,2.65]];

const edge=boardroom.door[0]-boardroom.doorSpan/2;
const right=edge+boardroom.doorSpan;
export const boardroomWalls = [
  volume('glass-north',[(edge-10.46)/2,boardroom.windowWall,edge+10.46,.12]),
  volume('east-jamb',[(right+3.74)/2,boardroom.windowWall,3.74-right,.12]),
  volume('wood-west',[-10.46,-2.76,.12,9.34]),
  volume('glass-south',[-3.36,1.91,14.2,.13]),
  volume('glass-east',[3.74,-2.76,.13,9.34]),
];
export const boardroomDoor = volume('boardroom-door',[boardroom.door[0],boardroom.door[2],boardroom.doorSpan,.14],0,2.49);
export const officePartitions = officeWalls();
const [tx,tz,tw,td] = boardroom.table;
export const tableVolumes = [
  volume('table-top',[tx,tz,tw,td],.74,.85),
  volume('table-base',[tx,tz,tw*.64,td*.47],0,.74),
];
export const seatVolumes = seats.flatMap(item => {
  const [x,,z] = item.anchor, dx=Math.sin(item.yaw), dz=Math.cos(item.yaw);
  return [
    volume(item.id+'-seat',item.bounds,.27,.52),
    volume(item.id+'-back',[x-dx*.245,z-dz*.245,Math.abs(dx)>.5?.12:.57,Math.abs(dz)>.5?.12:.60],.44,1.04),
  ];
});
const exterior = [
  volume('boundary-east',[10.64,-.92,.17,13.24]), volume('boundary-west',[-10.64,-.92,.17,13.24]),
  volume('boundary-south',[-4.43,5.67,12.54,.17]),
  volume('guest-lift-shaft',[storyBuilding.lift.x,storyBuilding.lift.z,2.02,2.04]),


  volume('banquet-prep',[6.28,-5.06,3.61,1.16],0,1.3),
  volume('hall-turn',[5.79,-4.3,4.07,.13]),
];
export const cabinetVolumes = [...adminOffice.stations.flatMap(s=>[volume('desk-'+s.slot,s.desk,0,1.33),volume('seat-'+s.slot,s.chair,0,1)]),
  ...adminOffice.benches.map((r,i)=>volume('break-'+i,r,0,.96))];
const planters=boardroom.planters.map(([x,,z],i)=>volume('planter-'+i,[x,z,.63,.65],0,1.52));
const staticVolumes = [...boardroomWalls,...officePartitions,...tableVolumes,...seatVolumes,...exterior,...cabinetVolumes,...planters];
const shaft = volume('staff-shaft',staffLift.restricted,0,2.48);
const openVolumes = [...staticVolumes,shaft], closedVolumes = [...openVolumes,boardroomDoor];
export function executiveVolumes(open: boolean) { return open ? openVolumes : closedVolumes; }
export function executiveWalkable(x: number,z: number,open: boolean, boarding=false) {
  const floor = level(executiveFloor);
  if(boarding&&contained(x,z,staffLift.restricted,.23))return Math.abs(x-staffLift.x)<.76&&z>staffLift.z-.76;
  if(z<=-7.7&&z>=-10.23&&x>=-12.68&&x<=10.7)return true;
  if(Math.abs(x-boardroom.door[0])<.85&&z<=-6.46&&z>=-7.7)return open;
  if(contained(x,z,adminOffice.rect,.34))return ![...officePartitions,...cabinetVolumes].some(r=>contained(x,z,r.rect,.2));
  if(passage(x,z))return !contained(x,z,staffLift.restricted,.205);
  if(x>=-10.15&&x<9.94&&z>2.01&&z<5.29){
    if(x>1.37&&x<2.18&&Math.abs(z-3.7)>.57)return false;
    return ![[-6.4,3.5,2.5,.85],[-6.4,4.5,.94,.6],[-3.6,3.7,.87,2.13],[-.86,3.7,.87,2.13],[-2.28,3.7,1,1]].some(r=>contained(x,z,r as Rect,.18));
  }
  return (contained(x,z,boardroom.bounds,.18)||contained(x,z,[7.2,-1.42,6.9,6.94])||contained(x,z,executiveRooms[0].rect,.26))&&
    (contained(x,z,adminOffice.rect,.2)||contained(x,z,[0,storyBuilding.centerZ,floor.width,floor.depth],-.20)) &&
    !executiveVolumes(open).some(item => (!boarding || item.id !== 'staff-shaft') && contained(x,z,item.rect,.205));
}
