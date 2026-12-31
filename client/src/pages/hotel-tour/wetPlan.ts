import {contained,type Floor,type Rect} from './building';
import {paRooms} from './pa01';

// Face the service landing on T1/2/3/RF. On T6 the vestibules open into the wellness wing.
export const publicBaths=([1,6,7,8,5] as Floor[]).flatMap(floor=>
 ['Nam','Nữ'].map((name,i)=>{
  const spa=floor===8,x=spa?5.4125+4.925*i:6.99+3.88*i;
  const z=spa?1.96:-20.91,w=spa?4.89:3.86,d=spa?3.54:3.28,s=spa?1:-1;
  return {floor,name,x,z,w,d,s,rect:[x,z+s*d/2,w,d] as Rect};
 }));
// The shared service landing runs past the two flights, into the WC lobby.
export const rearAccess=(floor:Floor)=>publicBaths.some(a=>a.floor===floor&&a.s<0);
export function landingWall(floor:Floor):Rect{
 const left=5.23,right=rearAccess(floor)?10.84:13.2;
 return [(left+right)/2,-19.39,right-left,.14];
}
export function wetPartitions(floor:Floor):Rect[]{
 const walls:Rect[]=[landingWall(floor)];
 for(const {floor:f,x,z,s,w,d} of publicBaths){
  if(f!==floor)continue;
  walls.push([x,z+s*d,w,.1],[x,z+s*(d+1.8)/2,.082,d-1.78]);
  for(const k of [-1,1])walls.push([x+k*w/2,z+s*d/2,.085,d],[x+k*(w+1.45)/4,z,(w-1.45)/2,.09]);
 }
 return walls;
}
export const ensuite=(r:typeof paRooms[number]):Rect=>[r.x-r.width/2+1,r.door[1]+r.side*4.68,1.88,2.94];
export function wetWalk(floor:Floor,x:number,z:number){
 const gym=floor===8;
 if(gym?(z<1.69||x<2.95):(x<4.82||z> -19.45))return;
 if(!gym&&z> -20.63)return x>=5.05&&x<=12.84&&z<=-19.65;
 for(const r of publicBaths){
  if(r.floor!==floor)continue;
  const dx=x-r.x,v=r.s*(z-r.z);
  if(Math.abs(v)<.32&&Math.abs(dx)<.51)return true;
  if(!contained(x,z,r.rect,-.25))continue;
  if(dx< -r.w/2+.95&&v<1.7)return false;
  if(gym&&dx>r.w/2-.84&&v<1.6)return false;
  if(v>1.57){
   const stall=Math.abs(dx)-r.w/4;
   if(v<2&&Math.abs(stall)>.41||Math.abs(dx)<.23||v>r.d-.98&&Math.abs(stall)<.55)return false;
  }
  return true;
 }
 return false;
}
