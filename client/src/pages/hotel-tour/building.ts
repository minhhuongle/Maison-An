import {tea,glassFixtures} from './roofPlan';
export type XY = [number, number];
export type XYZ = [number, number, number];
export type Rect = [x: number, z: number, width: number, depth: number];
// Stable scene IDs preserve existing guest scripts. Only labels determine physical levels.
export const executiveFloor=6 as const, weddingFloor=7 as const, roofFloor=5 as const;
export const roomFloors=[2,3,8,4] as const;
const room=(name:string,number:string,outlook:string,rate:number)=>({
  name,room:number,roomDoor:[-2.05,1.2] as XY,outlook,rate,kind:'room' as const
});
export const FLOOR_HEIGHT={lobby:4.65,upper:4.1,roof:3.4} as const;
const floors=[
  {id:1,label:'1',name:'Đại sảnh',height:FLOOR_HEIGHT.lobby,kind:'lobby'},
 {id:executiveFloor,label:'2',name:'Tầng Điều hành',height:FLOOR_HEIGHT.upper,kind:'executive'},
 {id:weddingFloor,label:'3',name:'Trung tâm tiệc cưới',height:FLOOR_HEIGHT.upper,kind:'wedding'},
 {id:2,label:'4',height:FLOOR_HEIGHT.upper,...room('Deluxe City View','405','thành phố',2000000)},
 {id:3,label:'5',height:FLOOR_HEIGHT.upper,...room('Executive River Suite','505','sông Sài Gòn',3000000)},
 {id:8,label:'6',height:FLOOR_HEIGHT.upper,...room('Junior Suite','601','sông Sài Gòn',5000000)},
 {id:4,label:'7',height:FLOOR_HEIGHT.upper,...room('Presidential Suite','701','sông Sài Gòn',9000000)},
 {id:roofFloor,label:'RF',height:FLOOR_HEIGHT.roof,name:'Sân thượng · Hồ bơi, Trà chiều & Sky Bar',kind:'roof'}
] as const;
export type Floor=typeof floors[number]['id'];
// One street line, one rear line. The forecourt starts beyond z=6.
export const PLAN_BOUNDS={west:-13.2,east:13.2,front:6,back:-24.4,width:26.4,depth:30.4,centerZ:-9.2} as const;
// Walkable polygons, fixtures, doors and agent coordinates share one plan.
export const SITE_SCALE=1.35;
export const BUILDING_BOUNDS=Object.fromEntries(Object.entries(PLAN_BOUNDS).map(([key,v])=>[key,v*SITE_SCALE])) as Record<keyof typeof PLAN_BOUNDS,number>;
export const BUILDING_WIDTH=BUILDING_BOUNDS.width, BUILDING_DEPTH=BUILDING_BOUNDS.depth;
export const FLOOR_CONFIG=floors.map((entry,i)=>({...entry,width:PLAN_BOUNDS.width,
  depth:PLAN_BOUNDS.depth,elevation:floors.slice(0,i).reduce<number>((y,f)=>y+f.height,.15)}));
export const level=(floor:Floor)=>FLOOR_CONFIG.find(item=>item.id===floor)!;
export const physicalFloor=Object.fromEntries(FLOOR_CONFIG.map(row=>[row.id,row.label])) as Record<Floor,string>;
export const originalRoofElevation=10.94; // local origin of the rooftop prefab only
export const levels=FLOOR_CONFIG;
export const elevationOrder=FLOOR_CONFIG;
export const facingRoom=(floor:Floor)=>physicalFloor[floor]+(floor===4||floor===8?'02':'06');
export const guestLevels=levels.filter(row=>row.kind!=='executive');

export const ELEVATOR_CORE_CONFIG=Object.freeze({
  x:6.45,z:-11.56,facingAngle:0,spacing:2.8,doorOffset:.92
});
function liftAxis(service:boolean){
  const {x:west,z,facingAngle,spacing,doorOffset}=ELEVATOR_CORE_CONFIG;
  const x=west+(service?spacing:0),doorZ=z+doorOffset;
  return {x,z,doorZ,facingAngle,hall:[x,doorZ+1.13] as XY,boarding:[x,doorZ+.47] as XY,
    cabin:[x-(service?0:.31),z+.1] as XY};
}
// The long swimming axis runs east–west. Keep the inland coping at z=2.705.
export const basinWidth=2.93*3;
export const poolFront=2.705+basinWidth;
export const terraceFront=poolFront+1.25;
export const storyBuilding = {
  centerZ: PLAN_BOUNDS.centerZ,
  base: { width: 27.8, depth: 21.75, centerZ: 1.44 },
  bounds: { min: [-14.5, -.99, -25.6], max: [14.5, level(roofFloor).elevation+5.1, terraceFront] },
  arrival: [-1.25, 10.85] as XY,
  entrance: { threshold: [0, 5.91] as XY, outside: [0, 7.37] as XY, inside: [0, 4.54] as XY },
  reception: { counter: [2.54, -2.61] as XY, staff: [2.54, -3.52] as XY, approach: [2.54, -1.35] as XY },
  lift: {...liftAxis(false),callX:5.29,w:2.04,d:1.82},
  staffLift: {...liftAxis(true),w:2.1,d:1.97,reader:[8.06,1.32,-10.44] as XYZ,
    restricted:[9.25,-11.75,2.59,2.58] as Rect },
  stairs: { x:8, z:-17, w:5.4, d:4.6 },
  room: {
    hallZ: 3.05, bounds: [-.35, -2.75, 12.17, 7.76] as Rect, bathDoor: [3.65, -2.5] as XY,
    bed: [-2.69, -4.48] as XY,
    furniture: [
      [-4.76, -4.9, .72, .66], [-.61, -4.9, .72, .66],
      [-4.72, -.04, 1.1, 1.58], [2.5, -.06, 2.42, .65], [1.6, -5.87, 1.52, .61],
      [-.13, -.11, 1.19, .65], [-3.75, -1.64, .98, 1.02], [4.91, -5.22, 1.13, 2.44],
    ] as Rect[],
  },
  rooftop: {
    pool: [0,2.705+basinWidth/2,20.2,basinWidth] as Rect, ladder: [-10.06,4.66] as XY, deck: [-11.04,4.66] as XY,
    parasolZ: 1.34, parasolSpan: 1.56,
    chairs: [-8.4,-6,-3.6,-1.2,1.2,3.6,6,8.4],
    seatIds:['sofa','seat-pool-middle','seat-pool-3','seat-pool-4','seat-pool-5','seat-pool-6','seat-pool-7','seat-pool-east'],
    bar: [-3.94, -3.02] as XY, barGuest: [-3.94, -1.62] as XY,
    lifeguard: [8.74, .08] as XY, attendant: [-10, .15] as XY,
    tea,
    gardenPlanters: [[1.48, -4.67, 1.93, .69], [3.95, -4.91, 1.79, .73]] as Rect[],
  },
} as const;


export const roomLevel = (floor: Floor) => {
  const entry = level(floor);
  return entry.kind === 'room' ? entry : undefined;
};
export function bedPlacement(floor: Floor): { at: XYZ; yaw: number; scale: XYZ } {
  const [x,z] = storyBuilding.room.bed;
  return { at:[x,0,z],yaw:floor === 4 ? .065 : floor === 2 ? -.045 : 0,scale:floor === 2 ? [.93,1,.94] : [1,1,1] };
}

export const contained = (x: number, z: number, [u, v, width, depth]: Rect, padding = 0) =>
  Math.abs(x - u) < width / 2 + padding && Math.abs(z - v) < depth / 2 + padding;

// Shared by festive scenery and pedestrian collision tests, clear of both entrances.
export const firBases:{arrival:Rect[];lobby:Rect[]}={
  arrival:[[-4.56,7.34,1.66,1.66],[4.56,7.34,1.66,1.66]],
  lobby:[[-4.57,3.54,1.52,1.52]]
};
export const fixtures = {
  arrival: [[7.6,12.43,1.84,3.1],[10.31,12.43,1.84,3.1],[13.02,12.43,1.84,3.1],[-15,24.6,2,2],
    [9.12, 9.68, 2.56, 1.14], [10.65, 10.8, 2.12, 1.04], [-10.22, 7.65, 1.28, .5], [10.65, 7.65, 1.28, .5],
    [1.6, 6.46, .45, .38], ...firBases.arrival],
  lobby: [
    [2.54, -2.61, 4.2, 1.18],
    [-9.7, .62, .86,.86],[-7.82, 2.57, 2.43, .86], [7.82, 2.43, 2.43, .86], [7.95, -.35, 2.11, .64],
    [2.54, -3.52, .42, .39], [8.06, 3.63, .44, .5], ...firBases.lobby,
  ],
  roof: [[-3.94, -3.02, 7.72, 1.04], [-10.73,-2,3.09,1.24], [8.74,.08,.7,.78],
    [-3,-18.21,6,1.21],[-3,-19.8,8.51,.97],
    ...[0,1,2].map(i=>[-11.95+i*1.78,-18.95,.07,1.67] as Rect),
    ...glassFixtures,[2.21,-15,1.22,7.81],[-10,.15,.48,.51],[-10.9,-5.3,1.18,.86],
    ...storyBuilding.rooftop.chairs.map(x=>[x,1.38,.64,1.54] as Rect),
    ...storyBuilding.rooftop.chairs.slice(1).map(x=>[x-1.2,storyBuilding.rooftop.parasolZ,.54,.54] as Rect), ...storyBuilding.rooftop.gardenPlanters],
} satisfies Record<string, Rect[]>;

export function walkable(x: number, z: number, floor: Floor, doors: { entrance: boolean; room: boolean; bath: boolean; lift: boolean }, swim = false, office = false) {
  const { centerZ, lift, room, rooftop, stairs } = storyBuilding;
  const { width, depth, kind } = level(floor);
  const margin = .21;
  if (kind === 'executive' || !office && floor === 1 && contained(x,z,storyBuilding.staffLift.restricted,margin)) return false;
  if (swim) return floor === 5 && contained(x, z, rooftop.pool, -.19);
  if (floor === 1 && z > 5.63) {
    if (z < 6.22 && (Math.abs(x) > 1.36 || !doors.entrance)) return false;
    return Math.abs(x) < 12.08 && z < 11.78 && !fixtures.arrival.some((box) => contained(x, z, box, margin));
  }
  if(floor===5&&z>5.74)return Math.abs(x)<11.87&&z<terraceFront-.43&&!contained(x,z,rooftop.pool,margin);
  if (!contained(x, z, [0, centerZ, width - .64, depth - .5]) && !(floor === 1 && Math.abs(x) < 1.38 && doors.entrance && z < 6.26 && z > 5.32)) return false;
  if (contained(x, z, [lift.x, lift.z, lift.w + .24, lift.d + .23], margin)) {
    return doors.lift && contained(x, z, [lift.x, lift.z + .23, lift.w - .28, lift.d + .3]);
  }
  if (kind === 'lobby') return !(office ? [...fixtures.lobby.filter(([x]) => x < 7), ...officeObstacles] : fixtures.lobby)
    .some((box) => contained(x, z, box, margin));
  if (kind === 'roof') return !contained(x, z, rooftop.pool, margin) && !fixtures.roof.some((box) => contained(x, z, box, margin));
  if (contained(x, z, [stairs.x, stairs.z, stairs.w, stairs.d], margin)) return false;
  if (contained(x, z, [-7.25, 1.79, .44, .46], margin)) return false;
  if (z< -6.28||contained(x,z,[3.81,-5.91,.58,.68],margin))return false;
  if (Math.abs(z - 1.2) < .36 && Math.abs(x) < 6.02 && !(doors.room && Math.abs(x + 2.05) < .63)) return false;
  if (z < 1.1 && (Math.abs(x - 5.78) < .31 || Math.abs(x + 6.2) < .31)) return false;
  if (Math.abs(z - room.bathDoor[1]) < .32 && x > 2.52 && x < 5.98 && !(doors.bath && Math.abs(x - room.bathDoor[0]) < .61)) return false;
  if (Math.abs(x - 2.57) < .27 && z < -2.46) return false;
  const bed = bedPlacement(floor), dx = x-bed.at[0], dz = z-bed.at[2], cos = Math.cos(bed.yaw), sin = Math.sin(bed.yaw);
  if (contained(dx*cos-dz*sin, dx*sin+dz*cos,[0,0,3.08*bed.scale[0],3.05*bed.scale[2]],margin)) return false;
  return !room.furniture.some((box) => contained(x, z, box, margin));
}

import { officeObstacles } from './operationsLayout';

