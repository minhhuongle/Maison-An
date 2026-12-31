import { executiveVolumes } from './executiveLayout';
import { Box3, Ray, Vector3 } from 'three';
import { fixtures, level, storyBuilding as building, type Rect } from './building';
import type { Snapshot } from './journey';
import type { DoorMotor } from './doors';
import { lanterns, shadeTrees } from './gardenLayout';

import {wetPartitions} from './wetPlan';
import {spinePartitions} from './spine';
import {rearWalls,rearFixtures,hallWalls} from './pa01';
const { room } = building;
const padding = .13;
const box = (rect: Rect, bottom: number, top: number) => {
  const [x, z, width, depth] = rect;
  return new Box3(new Vector3(x - width / 2 - padding, bottom - padding, z - depth / 2 - padding),
    new Vector3(x + width / 2 + padding, top + padding, z + depth / 2 + padding));
};

export function cameraObstructions(state: Snapshot) {
  const lift=state.staffPhase!=='IDLE' ? building.staffLift : building.lift;
  if (state.stage === 'cabin' || state.lift.phase === 'boarding' || state.lift.phase === 'leaving') {
    const sides: Rect[] = [[lift.x - 1.03, lift.z, .18, 2.04], [lift.x + 1.03, lift.z, .18, 2.04],
      [lift.x, lift.z - .86, 2.05, .18]];
    if (!['boarding', 'leaving', 'ready', 'arriving', 'opening'].some((phase) => phase === state.lift.phase)) {
      sides.push([lift.x, lift.doorZ, 1.9, .16]);
    }
    return [...sides.map((rect) => box(rect, 0, 2.25)), box([lift.x, lift.z, 2.08, 1.85], 2.17, 2.35)];
  }

  const { width, depth, height, kind } = level(state.floor);
  const wetWalls=wetPartitions(state.floor).map(w=>box(w,0,2.36));
  const near = building.centerZ + depth / 2;
  const far = building.centerZ - depth / 2;
  const sideWalls: Rect[] = [[-width / 2, building.centerZ, .18, depth], [width / 2, building.centerZ, .18, depth],
    [0, far, width, .18]];
  if (kind === 'lobby') {
    // Leave the east double doors clear for the follow camera on both crossings.
    sideWalls.splice(1,2,[width/2,(far+1)/2,.18,1-far],[width/2,(3+near)/2,.18,near-3]);
    sideWalls.push(...rearWalls,...rearFixtures);
    sideWalls.push([-width / 4 - .65, near, width / 2 - 1.3, .2], [width / 4 + .65, near, width / 2 - 1.3, .2]);
    if (!state.entrance && state.stage === 'arrival') sideWalls.push([0, near, 2.6, .18]);
    const walls = sideWalls.map((rect) => box(rect, 0, height));
    walls.push(box([width/2,2,.18,2],2.74,height));
    if(state.stage==='arrival')for(const sign of [-1,1]){
      for(const [x,z,h] of shadeTrees){
        walls.push(box([sign*x,z,.24,.24],0,h*.7));
        walls.push(box([sign*x,z,h*.73,h*.73],h*.49,h*1.08));
      }
      for(const [x,z,k] of lanterns)walls.push(box([sign*x,z,.24,.24],0,k*1.65));
    }
    return [...wetWalls,...walls, ...fixtures.lobby.map((rect, index) => box(rect, 0, index < 2 ? 1.12 : .91)),
      ...fixtures.arrival.map((rect) => box(rect, 0, 1.48)), box([0, building.centerZ, width, depth], height - .25, height)];
  }
  sideWalls.pop();
  sideWalls.push([-1.6,far,18.6,.18]);
  if(kind==='executive'){
    return [...wetWalls,...executiveVolumes(!!state.managementDoor).map(v=>box(v.rect,v.min,v.max)),
      ...spinePartitions(state.floor).map(r=>box(r,0,height)), box([0,building.centerZ,width,depth],height-.25,height)];
  }
  if(kind==='wedding'){
    const partitions=spinePartitions(state.floor);
    return [...wetWalls,...sideWalls.map(r=>box(r,0,height)),...partitions.map(r=>box(r,0,2.5)),
      box([0,building.centerZ,width,depth],height-.25,height)];
  }
  if (kind === 'roof') {
    return [...wetWalls,...sideWalls.map((rect) => box(rect, 0, .92)), box([0, near, width, .14], 0, .92),
      ...fixtures.roof.map((rect, index) => box(rect, 0, index === 1 ? 1.87 : .98))];
  }
  if((state.management||state.roomId)&&!state.suiteId)return [...wetWalls,...[...sideWalls,...hallWalls(state.floor),...spinePartitions(state.floor)].map(r=>box(r,0,height))];
  const partition: Rect[] = [[0,-6.58,12,.15],[-4.39, 1.2, 3.13, .18], [2.31, 1.2, 7.38, .18],
    [5.78, -3.16, .15, 8.34], [-6.2, -3.16, .15, 8.34], [2.57, -4.59, .15, 4.19]];
  if (!state.fixtures.bathdoor) partition.push([3.76, room.bathDoor[1], 2.44, .16]);
  return [...sideWalls.concat(partition, [[0, near, width, .18]]).map((rect) => box(rect, 0, height)),
    ...room.furniture.map((rect) => box(rect, 0, .8)),
    box([0, building.centerZ, width, depth], height - .24, height)];
}

/** A thick boom sweep against room walls, fixtures and the lift shell. */
const localRay=new Ray();
const leafBox=new Box3();
export function clipCamera(origin: Vector3, candidate: Vector3, bounds: Box3[], floorY: number, ray: Ray, hit: Vector3, door?:DoorMotor) {
  const length = candidate.distanceTo(origin);
  if (length < .04) return candidate;
  ray.origin.copy(origin).y -= floorY;
  ray.direction.subVectors(candidate, origin).divideScalar(length);
  let limit = length;
  // Transform the camera boom into leaf-local coordinates. This also clips an open, rotated door.
  if(door)for(const leaf of door.leaves){
    const angle=door.angle(leaf), c=Math.cos(angle), s=Math.sin(angle);
    const x=origin.x-leaf.pivot[0],z=origin.z-leaf.pivot[1],v=ray.direction;
    localRay.origin.set(c*x-s*z,origin.y-floorY,s*x+c*z);
    localRay.direction.set(c*v.x-s*v.z,v.y,s*v.x+c*v.z);
    leafBox.min.set(-padding,-padding,-.19);
    leafBox.max.set(leaf.width+padding,2.1+padding,.19);
    const contact=localRay.intersectBox(leafBox,hit);
    if(contact)limit=Math.min(limit,Math.max(.035,contact.distanceTo(localRay.origin)-.05));
  }
  for (const solid of bounds) {
    if (solid.containsPoint(ray.origin)) {
      // When a character stands at the lip of a padded fixture, keep the eye in place.
      const near = ray.intersectBox(solid, hit);
      if (near && near.distanceTo(ray.origin) >= limit) limit = Math.min(limit, .09);
      continue;
    }
    const contact = ray.intersectBox(solid, hit);
    if (contact) limit = Math.min(limit, Math.max(.035, contact.distanceTo(ray.origin) - .07));
  }
  return candidate.copy(origin).addScaledVector(ray.direction, limit);
}
