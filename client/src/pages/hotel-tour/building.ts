export type XY = [number, number];
export type XYZ = [number, number, number];
export type Floor = 1 | 2 | 3 | 4 | 5 | 6;
export type Rect = [x: number, z: number, width: number, depth: number];

// Preserve the original guest destination IDs used by the room and service scripts.
// Floor numbers on signs follow the physical order.
export const executiveFloor = 6 as const;
export const physicalFloor: Record<Floor, string> = { 1:'1', 6:'2', 2:'3', 3:'4', 4:'5', 5:'RF' };
const floorTwoHeight = 4.68;
export const originalRoofElevation = 10.94;
export const levels = [
  { id: 1, name: 'Đại sảnh', elevation: .15, height: 3.05, width: 21.7, depth: 13.65, kind: 'lobby' },
  { id: 2, name: 'Deluxe City View', elevation: 3.2 + floorTwoHeight, height: 2.52, width: 21.7, depth: 13.65, kind: 'room', room: '305', roomDoor: [-2.05, 1.2] as XY, outlook: 'thành phố' },
  { id: 3, name: 'Executive River Suite', elevation: 5.72 + floorTwoHeight, height: 2.49, width: 21.7, depth: 13.65, kind: 'room', room: '405', roomDoor: [-2.05, 1.2] as XY, outlook: 'sông Sài Gòn' },
  { id: 4, name: 'Presidential Suite', elevation: 8.21 + floorTwoHeight, height: 2.73, width: 19.6, depth: 12.1, kind: 'room', room: '505', roomDoor: [-2.05, 1.2] as XY, outlook: 'sông Sài Gòn' },
  { id: 5, name: 'Sân thượng · Hồ bơi, Trà chiều & Sky Bar', elevation: originalRoofElevation + floorTwoHeight, height: 2.05, width: 20, depth: 12.06, kind: 'roof' },
  { id: executiveFloor, name: 'Tầng Điều hành', elevation: 3.2, height: floorTwoHeight, width: 21.7, depth: 13.65, kind: 'executive' },
] as const;
export const facingRoom=(floor:Floor)=>physicalFloor[floor]+'06';
export const guestLevels = levels.filter(item=>item.id!==executiveFloor).sort((a,b)=>a.elevation-b.elevation);
export const elevationOrder = [...levels].sort((a,b) => a.elevation-b.elevation);

export const storyBuilding = {
  centerZ: -.95,
  base: { width: 27.8, depth: 21.75, centerZ: 1.44 },
  bounds: { min: [-14, -.99, -9.5], max: [14, 14.6 + floorTwoHeight, 12.32] },
  arrival: [-1.25, 10.85] as XY,
  entrance: { threshold: [0, 5.91] as XY, outside: [0, 7.37] as XY, inside: [0, 4.54] as XY },
  reception: { counter: [-5.05, -2.61] as XY, staff: [-5.05, -3.52] as XY, approach: [-5.05, -1.35] as XY },
  lift: { x:-8.6,z:-3.35,doorZ:-2.52,callX:-9.73,w:2.04,d:1.82,hall:[-8.6,-1.31] as XY,
    boarding:[-8.6,-1.67] as XY,cabin:[-9.01,-3.09] as XY },
  staffLift: {x:9.25,z:-11.6,doorZ:-10.64,w:2.1,d:1.97,hall:[9.25,-9.51] as XY,
    boarding:[9.25,-10.17] as XY,cabin:[9.25,-11.46] as XY,reader:[8.06,1.32,-10.44] as XYZ,
    restricted:[9.25,-11.75,2.59,2.58] as Rect },
  stairs: { x: -8.75, z: -5.55, w: 2.35, d: 3.1 },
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
    pool: [4.33, 2.32, 8.08, 2.93] as Rect, ladder: [.65, 2.23] as XY, deck: [-.36, 2.23] as XY,
    bar: [-3.94, -3.02] as XY, barGuest: [-3.94, -1.62] as XY,
    lifeguard: [8.74, .08] as XY, attendant: [-3.94, 3.65] as XY,
    tea: { table: [3.42, -1.38] as XY, seat: [3.42, -.61] as XY, approach: [3.42, -.36] as XY,
      host: [5.68, -1.96] as XY, hostApproach: [5.68, -1.13] as XY, service: [4.47, -1.38] as XY,
      zone: [3.85, -1.5, 5.45, 2.6] as Rect },
    gardenPlanters: [[1.48, -4.67, 1.93, .69], [3.95, -4.91, 1.79, .73]] as Rect[],
  },
} as const;

export const level = (floor: Floor) => levels[floor - 1];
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
  arrival: [[-8.68, 8.68, 3.25, 2.25], [-4.1, 11.08, 2.12, 1.04], [6.4, 11.09, 2.12, 1.04],
    [9.12, 9.68, 2.56, 1.14], [10.65, 10.8, 2.12, 1.04], [-10.22, 7.65, 1.28, .5], [10.65, 7.65, 1.28, .5],
    [1.6, 6.46, .45, .38], ...firBases.arrival],
  lobby: [
    [-5.05, -2.61, 4.2, 1.18], [1.48, -3.35, 3.3, 1.35],
    [-7.82, 2.57, 2.43, .86], [7.82, 2.43, 2.43, .86], [7.95, -.35, 2.11, .64],
    [-5.05, -3.52, .42, .39], [1.43, -4.25, .43, .49], [8.06, 3.63, .44, .5], ...firBases.lobby,
  ],
  roof: [[-3.94, -3.02, 7.72, 1.04], [-6.6, .18, 3.09, 1.24], [8.74, .08, .7, .78], [-6.74, 3.2, 2.54, 1.3],
    [3.42, -1.38, 1.45, .65], [3.42, -2.18, 1.82, .51], [1.63, -1.56, .82, .72],
    [5.68, -1.96, .45, .41], [6.65, -.35, .76, .68], [-4.7, 3.54, 1.55, .6], [-.8, 4.08, 1.6, .64],
    [-3.94, 3.65, .48, .51], ...storyBuilding.rooftop.gardenPlanters],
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
  if (!contained(x, z, [0, centerZ, width - .64, depth - .5]) && !(floor === 1 && Math.abs(x) < 1.38 && doors.entrance && z < 6.26 && z > 5.32)) return false;
  if (contained(x, z, [lift.x, lift.z, lift.w + .24, lift.d + .23], margin)) {
    return doors.lift && contained(x, z, [lift.x, lift.z + .23, lift.w - .28, lift.d + .3]);
  }
  if (kind === 'lobby') return !(office ? [...fixtures.lobby.filter(([x]) => x < 7), ...officeObstacles] : fixtures.lobby)
    .some((box) => contained(x, z, box, margin));
  if (kind === 'roof') return !contained(x, z, rooftop.pool, margin) && !fixtures.roof.some((box) => contained(x, z, box, margin));
  if (contained(x, z, [stairs.x, stairs.z, stairs.w, stairs.d], margin)) return false;
  if (contained(x, z, [-7.25, 1.79, .44, .46], margin)) return false;
  if (Math.abs(z - 1.2) < .36 && Math.abs(x) < 6.02 && !(doors.room && Math.abs(x + 2.05) < .63)) return false;
  if (z < 1.1 && (Math.abs(x - 5.78) < .31 || Math.abs(x + 6.2) < .31)) return false;
  if (Math.abs(z - room.bathDoor[1]) < .32 && x > 2.52 && x < 5.98 && !(doors.bath && Math.abs(x - room.bathDoor[0]) < .61)) return false;
  if (Math.abs(x - 2.57) < .27 && z < -2.46) return false;
  const bed = bedPlacement(floor), dx = x-bed.at[0], dz = z-bed.at[2], cos = Math.cos(bed.yaw), sin = Math.sin(bed.yaw);
  if (contained(dx*cos-dz*sin, dx*sin+dz*cos,[0,0,3.08*bed.scale[0],3.05*bed.scale[2]],margin)) return false;
  return !room.furniture.some((box) => contained(x, z, box, margin));
}

import { officeObstacles } from './operationsLayout';

