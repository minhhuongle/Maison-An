import { Box3, Ray, Vector3 } from 'three';
import { executiveFloor, level, type XYZ } from '../building';
import { boardroom, executiveVolumes, gmSeat, seats } from '../executiveLayout';
import { deckAt, gmLaptopScale } from './laptopMotion';

const elevation=level(executiveFloor).elevation;
const point=([x,y,z]:XYZ) => new Vector3(x,elevation+y,z);
const bounds=executiveVolumes(true).filter(box => box.id !== 'glass-north' && box.id !== 'glass-south');
const boxes=executiveVolumes(true).map(({rect:[x,z,w,d],min,max}) => new Box3(
  point([x-w/2,min,z-d/2]),point([x+w/2,max,z+d/2]),
));
const occupants = seats.filter(seat=>seat.agent).map(({ anchor:[x,,z] }) => new Box3(
  point([x-.31,.14,z-.25]),point([x+.31,1.36,z+.25]),
));
const pendants = boardroom.pendants.map(x => new Box3(
  point([x-.75,3.62,boardroom.table[1]-.75]),point([x+.75,4.24,boardroom.table[1]+.75]),
));
const clearance=.17;
const workstations=seats.filter(s=>s.agent||s===gmSeat).map(seat=>{
  const [x,y,z]=deckAt(seat),gm=seat===gmSeat,scale=gm?gmLaptopScale:1;
  const dx=(gm?.15:.165)*scale,dz=(gm?.165:.15)*scale;
  return new Box3(point([x-dx,y,z-dz]),point([x+dx,y+.24*scale,z+dz]));
});
const padded=[...boxes,...occupants,...pendants,...workstations].map(box=>box.clone().expandByScalar(clearance));
const sight=bounds.map(({rect:[x,z,w,d],min,max}) => new Box3(
  point([x-w/2,min,z-d/2]),point([x+w/2,max,z+d/2]),
));
const shots = [
  { name:['Toàn cảnh','Establishing shot'], eye:[2.68,3.28,-6.48], aim:[-4.43,1.05,-2.59] },
  { name:['Đón các trưởng bộ phận','Boardroom entrance'], eye:[-2.31,2.66,-4.39], aim:boardroom.door },
  { name:['Sau vai chủ tọa','Over the chair'], eye:[2.72,1.82,-2.43], aim:[-6.2,1.45,-2.85] },
  { name:['Người phát biểu','Speaker focus'], eye:[-3.1,2.01,-2.66], aim:[-4.28,1.20,-4.9] },
  { name:['Phản biện','Reaction'], eye:[-2.14,1.73,-2.69], aim:[-5.65,1.15,-.8] },
  { name:['Màn hình trình chiếu','Presentation screen'], eye:[-4.42,2.64,-2.85], aim:boardroom.screen },
  { name:['Hồ sơ phê duyệt','Decision close-up'], eye:[1.83,1.64,-1.27], aim:[.08,.88,-2.42] },
  { name:['Kết thúc','Closing shot'], eye:[-9.54,3.14,.69], aim:[-3.16,.94,-2.85] },
] satisfies { name:[string,string]; eye:XYZ; aim:XYZ }[];
export const shotNames=shots.map(shot=>shot.name);

export function cameraVolumeFree(p: Vector3) {
  const [x,z,w,d]=boardroom.bounds;
  return p.y>elevation+.32 && p.y<elevation+3.88 &&
    Math.abs(p.x-x)<w/2-.25 && Math.abs(p.z-z)<d/2-.25 &&
    !padded.some(box=>box.containsPoint(p));
}
export function clearCameraPath(from: Vector3,to: Vector3) {
  const count=Math.max(1,Math.ceil(from.distanceTo(to)/.065)), at=new Vector3();
  for(let i=0;i<=count;i++) if(!cameraVolumeFree(at.lerpVectors(from,to,i/count))) return false;
  return true;
}
function lineOfSight(from:Vector3,to:Vector3) {
  const direction=to.clone().sub(from);
  const distance=direction.length();
  const ray=new Ray(from,direction.normalize());
  const hit=new Vector3();
  return !sight.some(box=>ray.intersectBox(box,hit) && from.distanceTo(hit)<distance-.17);
}
export function planShot(index:number,speaker?:string) {
  const shot=shots[index] ?? shots[0];
  const person=seats.find(item=>item.agent===speaker);
  const aim=point(index===3 && person ? [person.anchor[0],1.27,person.anchor[2]] : shot.aim);
  const preferred=point(shot.eye);
  const candidates=[preferred,preferred.clone().add(new Vector3(0,.34,0)),
    point([-4.6,3.13,-2.6]),point([2.68,3.28,-6.48]),point([-9.54,3.14,.69])];
  const eye=candidates.find(at=>cameraVolumeFree(at)&&lineOfSight(at,aim));
  return eye ? {eye,aim} : {eye:point(shots[0].eye),aim:point(shots[0].aim)};
}
export function planCameraPath(from:Vector3,to:Vector3) {
  if (clearCameraPath(from,to)) return [to.clone()];
  const high=elevation+3.30;
  const upper=(p:Vector3)=>new Vector3(p.x,high,p.z);
  const route=[from,upper(from),upper(to),to];
  return route.slice(1).every((p,i)=>clearCameraPath(route[i],p)) ? route.slice(1) : [];
}
export const managerEye = { standing:1.65,sitting:1.26 };
export const chairEyeAnchor = gmSeat.anchor;
