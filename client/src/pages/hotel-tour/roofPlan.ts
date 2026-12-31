import type {Rect,XY} from './building';
// RF plan coordinates, in the same space as navigation, seating and the lift.
const glassWidth=11.2;
export const greenhouse:Rect=[-5.55,-12.52,glassWidth,7.24*3.46*3/glassWidth];
const [gx,gz,gw,gd]=greenhouse;
export const teaTables:XY[]=[[-8.2,-10.9],[-8.2,-14.14],[-2.9,-10.9],[-2.9,-14.14]];
const [tx,tz]=teaTables[0];
export const tea = {
  table:teaTables[0], seat:[tx,tz+.77] as XY, approach:[tx,tz+1.11] as XY,
  host:[tx+1.72,tz] as XY, hostApproach:[tx+1.72,tz-1.02] as XY, service:[tx+1.05,tz] as XY,
  banquette:[tx,tz-.8] as XY, zone:greenhouse, entrance:[gx,gz+gd/2] as XY,
};
export const glassFixtures:Rect[]=[
 [gx,gz-gd/2,gw,.06],[gx-gw/2,gz,.06,gd],[gx+gw/2,gz,.06,gd],
 [tx,tz,1.45,.98],[...tea.banquette,1.82,.51],[...tea.host,.45,.41],
 ...teaTables.slice(1).map(([x,z]):Rect=>[x,z,2.46,1.26])
];
for(const s of [-1,1]){
 glassFixtures.push([gx+s*(gw/4+.56),gz+gd/2,gw/2-1.12,.06]);
 for(const k of [-1,1])glassFixtures.push([gx+s*(gw/2-.72),gz+k*(gd/2-.74),.84,.84]);
}
