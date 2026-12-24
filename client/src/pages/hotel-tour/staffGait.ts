// Dimensions in rig space. Only the root carries the individual's uniform scale.
export const staff = { hip:.698, segment:.313, sole:.072, stride:.92, support:.54, head:.8, arm:.267, speed:1.56 };
export function newGait(seed=0) {
  return { distance:0, phase:seed%1, effort:0, x:NaN,z:NaN, yaw:NaN, pivot:0, hip:staff.hip, shift:0 };
}
export type Gait = ReturnType<typeof newGait>;
export function travel(g:Gait,x:number,z:number,yaw:number,scale:number,dt:number,locked=false) {
  // Sample the collision-resolved floor position, never a velocity, camera or lift elevation.
  const delta=Math.hypot(x-g.x,z-g.z);
  const turn=Number.isFinite(g.yaw)?Math.atan2(Math.sin(yaw-g.yaw),Math.cos(yaw-g.yaw)):0;
  g.x=x;g.z=z;g.yaw=yaw;
  const step=!locked&&delta<=Math.min(1.1,.018+dt*4.5)?delta/scale:0;
  g.distance+=step;
  g.phase=(g.phase+step/staff.stride)%1;
  const k=Math.min(1,dt*9);
  g.effort+=Math.max(-k,Math.min(k,(step>.00001?1:0)-g.effort));
  g.pivot=locked?0:Math.max(g.pivot-dt*6,!dt||step||Math.abs(turn)<dt*.65?0:Math.min(1,Math.abs(turn)*.44/dt));
  const cycle=g.phase*Math.PI*2;
  g.hip=staff.hip-g.effort*(.046+.019*Math.cos(2*cycle-.25));
  g.shift=.022*g.effort*Math.sin(cycle);
}
export function foot(g:Gait,right:boolean) {
  const p=(g.phase+(right?.5:0))%1, support=staff.support;
  const t=Math.max(0,(p-support)/(1-support)), wave=Math.sin(t*Math.PI);
  // Linear stance cancels root translation. Ease the unloaded foot forward.
  const z=staff.stride*(support/2-(t?support*(1-t*t*(3-2*t)):p))*g.effort;
  const lift=wave*.105*g.effort+g.pivot*(right===(g.phase<.5)?.034:0);
  const dy=g.hip-staff.sole-lift;
  const knee=2*Math.acos(Math.min(1,Math.hypot(z,dy)/(staff.segment*2)));
  const thigh=-Math.atan2(z,dy)-knee/2;
  const pitch=wave*Math.cos(t*Math.PI)*.42*g.effort;
  return {thigh,knee,ankle:pitch-thigh-knee,z,lift,pitch};
}
