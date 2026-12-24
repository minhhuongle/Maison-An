import { Vector3 } from 'three';
import { storyBuilding } from './building';

const { min, max } = storyBuilding.bounds;
export const hotelCorners = [min[0], max[0]].flatMap((x) => [min[1], max[1]].flatMap((y) => [min[2], max[2]].map((z) => new Vector3(x,y,z))));
const up = new Vector3(0,1,0);

export function fitHotel(eye: Vector3, target: Vector3, yaw: number, elevation: number, aspect: number, fov: number) {
  target.set((min[0]+max[0])/2,(min[1]+max[1])/2,(min[2]+max[2])/2);
  const backward = new Vector3(Math.sin(yaw)*Math.cos(elevation), Math.sin(elevation), Math.cos(yaw)*Math.cos(elevation));
  const right = new Vector3().crossVectors(up,backward).normalize();
  const vertical = new Vector3().crossVectors(backward,right).normalize();
  const tan = Math.tan(fov*Math.PI/360)*.84;
  const relative = new Vector3();
  let distance = 0;
  for (const corner of hotelCorners) {
    relative.subVectors(corner,target);
    const depth = relative.dot(backward);
    distance = Math.max(distance, depth + Math.abs(relative.dot(right))/(tan*Math.max(.2,aspect)),
      depth + Math.abs(relative.dot(vertical))/tan);
  }
  eye.copy(target).addScaledVector(backward,distance);
}
