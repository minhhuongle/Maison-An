import {bayXs} from './hospitalityRoutes';
import {gardenPool} from './estate';
import { contained, type Rect, type XY } from './building';

// Hotel-local metres. The PA01 apron ends at z=11.78. Only the paved crossing
// connects it to the promenade, and the public carriageway stays out of bounds.
export const apronEdge = 11.78;
export const gardenLawn: Rect = [0,14.68,28.2,5.79];
export const promenade = 15.13;
export const gardenStop: XY = [0,promenade];
export const gardenPaths: Rect[] = [
  [0,promenade,28.2,1.29], [0,14.89,3.53,5.5], [0,17.45,28.2,.35],
  [-13,14.89,1.97,5.5], [13,14.89,1.97,5.5]
];
export const borders:Rect[]=[];
export const shadeTrees:number[][]=[[17.46,-18.31,3.3],[17.46,-12.81,3.3],[17.46,-7.31,3.3],[17.35,8.61,3.11]];
export const lanterns:number[][]=[[3.3,22.86,1.33],[9.14,21.85,1.48]];
export const gardenBench:Rect=[16.22,-1.55,1.93,.57];
export function inGarden(x:number,z:number) {
  // Existing west sidewalk, ending just in front of the guard's barrier.
  // Bridge the 5mm seam between the apron and lawn on the central crossing.
  if(z>=apronEdge&&z<=11.8&&Math.abs(x)<1.35)return true;
  if(x>=-14.95&&x<=-13.8&&z>=promenade&&z<=23.5)return true;
  if(Math.hypot((x-gardenPool[0])/1.6,(z-gardenPool[1])/.94)<1)return false;
  return z>=apronEdge&&contained(x,z,gardenLawn)&&!bayXs.some(u=>Math.abs(x-u)<1.29&&z<14.52)
    &&!(Math.abs(Math.abs(x)-3.08)<.41&&Math.abs(z-15.9)<.38);
}
