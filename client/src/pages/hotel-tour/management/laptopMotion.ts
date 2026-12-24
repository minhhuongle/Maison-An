import { MathUtils, Quaternion, Vector3, Matrix4, type Group } from 'three';
import type { Seat } from '../executiveLayout';
import type { XYZ } from '../building';

export const executiveDeckWidth=.33, executiveDeckDepth=.224;
export const gmLaptopScale=1.52;
export const openAngle=-.20;
export const closedAngle=Math.PI/2;
export type LaptopPhase='carried'|'transfer'|'desk';

// Bring the two outermost workspaces inward over the curved ends of the table.
export const deskDepth=(seat:Seat)=>Math.abs(seat.anchor[0]+3.55)>3.1?1.36:.94;
export function deckAt(seat:Seat):XYZ {
  return seat.id==='GM' ? [.325,.861,-2.87] :
    [seat.anchor[0],.861,seat.anchor[2]+Math.cos(seat.yaw)*(deskDepth(seat)+.058)];
}

// Local +Z faces the typist. The folded device hangs vertically just below the right palm.
const grip=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
  new Vector3(0,0,1),new Vector3(1,0,0),new Vector3(0,1,0),
));
const upAxis=new Vector3(0,1,0);
export function workstation(seat:Seat) {
  return {point:new Vector3(...deckAt(seat)),rotation:new Quaternion().setFromAxisAngle(upAxis,seat.yaw+Math.PI)};
}

// The same group moves between two transforms. During a speech, the open laptop stays on the desk.
export function placeLaptop(device:Group,hinge:Group,actor:Group,hand:Group,
                            dock:ReturnType<typeof workstation>|undefined,amount:number):LaptopPhase {
  if(dock && amount>=1){
    device.position.copy(dock.point);
    device.quaternion.copy(dock.rotation);
    hinge.rotation.x=openAngle;
    return 'desk';
  }
  const t=dock?MathUtils.smoothstep(amount,.06,.81):0;
  hand.getWorldPosition(device.position);
  device.parent!.worldToLocal(device.position);
  device.quaternion.copy(actor.quaternion);
  device.translateX(.02+.32*Math.sin(t*Math.PI));
  device.translateY(-.126);
  device.quaternion.multiply(grip);
  if(dock && t>0) {
    device.position.lerp(dock.point,t);
    device.position.y+=.79*Math.sin(t*Math.PI);
    device.quaternion.slerp(dock.rotation,t);
  }
  hinge.rotation.x=MathUtils.lerp(closedAngle,openAngle,MathUtils.smoothstep(amount,.75,1));
  return t===0?'carried':'transfer';
}
