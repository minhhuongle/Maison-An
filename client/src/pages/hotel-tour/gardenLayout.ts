import { contained, type Rect, type XY } from './building';

// Hotel-local metres. The PA01 apron ends at z=11.78. Only the paved crossing
// connects it to the promenade, and the public carriageway stays out of bounds.
export const apronEdge = 11.78;
export const gardenLawn: Rect = [0,14.89,28.2,5.49];
export const promenade = 15.13;
export const gardenStop: XY = [0,promenade];
export const gardenPaths: Rect[] = [
  [0,promenade,28.2,1.29], [0,14.89,3.53,5.5], [0,17.45,28.2,.35],
  [-13,14.89,1.97,5.5], [13,14.89,1.97,5.5]
];
export const borders: Rect[] = [
  [4.26,12.72,3.18,.52], [9.76,12.72,3.46,.52], [9.85,16.63,3.49,.58], [4.34,16.67,3,.58]
];
export const shadeTrees = [[7.18,13.25,2.73],[10.56,13.61,2.39],[7.41,16.9,3.36],[3.46,17.05,2.61]] as const;
export const lanterns = [[2.24,13.04,1.12],[2.24,16.46,1.12],[8.61,14.21,1]] as const;
export const gardenBench: Rect = [4.86,14.09,1.93,.57];
const obstacles: Rect[] = [
  ...borders, gardenBench,
  ...shadeTrees.map(([x,z,h]):Rect=>[x,z,h*.17,h*.17]),
  ...lanterns.map(([x,z]):Rect=>[x,z,.24,.24])
];
export function inGarden(x:number,z:number) {
  const side=Math.abs(x);
  const inset=.22;
  if(z<=gardenLawn[1]-gardenLawn[3]/2+inset)return z>=apronEdge && side<gardenPaths[1][2]/2-.16;
  if(!contained(x,z,gardenLawn,-inset))return false;
  for(const footprint of obstacles)if(contained(side,z,footprint,.24))return false;
  return true;
}
