import type {XYZ} from '../building';

export interface Profile {
 facadeStyle:string;
 roofProfile:string;
 floorPalette:readonly [string,string,string,...string[]];
 columnGrid:readonly number[];
 circulationType:string;
 lightingMood:string;
 floors:readonly string[];
}
type Shape='box'|'round'|'light'|'glass'|'ball';
export interface Part {at:XYZ;size:XYZ;rotation:XYZ;color:string}
export type Design=(detail:boolean)=>Drawing;

// Architectural drawings use local metres. Positive Z faces the visitor.
// Only the envelope is cut. Tracks, moving actors and the street never join it.
export class Drawing {
 readonly parts=new Map<Shape,Part[]>();
 constructor(readonly profile:Profile, readonly cutZ:number, readonly span:number, readonly merged=false){}
 private add(shape:Shape,x:number,y:number,z:number,w:number,h:number,d:number,color:string,rz=0,rx=0,ry=0){
  const list=this.parts.get(shape)??[];
  list.push({at:[x,y,z],size:[w,h,d],color,rotation:[rx,ry,rz]});
  this.parts.set(shape,list);
 }
 box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,rz=0,rx=0,ry=0)=>this.add('box',x,y,z,w,h,d,c,rz,rx,ry);
 light=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,rz=0)=>this.add('light',x,y,z,w,h,d,c,rz);
 glass=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,rz=0)=>this.add('glass',x,y,z,w,h,d,c,rz);
 round=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,rx=0)=>this.add('round',x,y,z,w,h,d,c,0,rx);
 ball=(x:number,y:number,z:number,r:number,c:string)=>this.add('ball',x,y,z,r,r,r,c);
 // A slab with an actual opening for the stair flight, including the landing.
 slab(y:number,w:number,d:number,c:string,gap?:[number,number,number,number]){
  if(!gap){this.box(0,y,0,w,.24,d,c);return;}
  const [l,r,b,f]=gap;
  this.box((l-w/2)/2,y,0,w/2+l,.24,d,c);
  this.box((r+w/2)/2,y,0,w/2-r,.24,d,c);
  this.box((r+l)/2,y,(b-d/2)/2,r-l,.24,b+d/2,c);
  this.box((r+l)/2,y,(f+d/2)/2,r-l,.24,d/2-f,c);
 }
}

export function monitor(p:Drawing,x:number,y:number,z:number,w=1,lit='#72e2e8'){
 p.box(x,y-.34*w,z,.11*w,.46*w,.11*w,'#364759');
 p.box(x,y,z,w,.64*w,.12,'#152535');
 p.light(x,y,z+.07,.87*w,.51*w,.02,lit);
}

export function chair(p:Drawing,x:number,y:number,z:number,color:string){
 p.box(x,y+.39,z,.74,.16,.69,color);
 p.box(x,y+.72,z-.31,.74,.64,.13,color);
 for(const i of [-1,1])p.box(x+i*.27,y+.19,z,.07,.38,.56,'#4f6171');
}
