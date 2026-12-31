import {useLayoutEffect,useMemo} from 'react';
import {BufferGeometry,CanvasTexture,Float32BufferAttribute,RepeatWrapping,SRGBColorSpace} from 'three';
import type {Rect} from './building';

type Finish='stone'|'runner'|'timber'|'teak'|'wool'|'walnut';
const materials=new Map<Finish,CanvasTexture>();
// Generated once, entirely local. UVs below are in world units, including across cuts.
function makeMap(kind:Finish){
  const previous=materials.get(kind);
  if(previous)return previous;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const pen=canvas.getContext('2d');
  if(!pen)return null;
  let seed=12817;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const fill=(style:string,x:number,y:number,w:number,h:number)=>{
    pen.fillStyle=style;pen.fillRect(x,y,w,h);
  };
  if(kind==='stone'){
    const pixels=pen.createImageData(1024,1024);
    const bands=Array.from({length:6},(_,octave)=>{
      const n=4<<octave;
      const values=Float32Array.from({length:n*n},()=>random()-.5);
      return (x:number,y:number)=>{
        const a=x*n,b=y*n,u=Math.floor(a),v=Math.floor(b);
        const t=a-u,s=b-v,fx=t*t*(3-2*t),fy=s*s*(3-2*s);
        const at=(i:number,j:number)=>values[(j%n)*n+i%n];
        return ((at(u,v)*(1-fx)+at(u+1,v)*fx)*(1-fy)+(at(u,v+1)*(1-fx)+at(u+1,v+1)*fx)*fy)/(1<<octave);
      };
    });
    // A coarse periodic field with fine ridges. Keep the first render cheap on phones.
    for(let y=0;y<1024;y+=2)for(let x=0;x<1024;x+=2){
      let f=0;for(const band of bands)f+=band(x/1024,y/1024);
      const wave=Math.abs(Math.sin(Math.PI*((x*2+y*3)/1024+f*2.4)));
      const tint=f*17-Math.max(0,1-wave*5)**3*40-wave*4+random()*2;
      for(const p of [0,1,1024,1025]){
        const i=(y*1024+x+p)*4;
        pixels.data[i]=244+tint;pixels.data[i+1]=230+tint;pixels.data[i+2]=206+tint;pixels.data[i+3]=255;
      }
    }
    pen.putImageData(pixels,0,0);
  }else if(kind==='runner'||kind==='wool'){
    fill(kind==='runner'?'#812938':'#416069',0,0,1024,1024);
    const gold='#ddb777';
    for(let x=32;x<1024;x+=64)for(let y=0;y<1024;y+=64){
      pen.save();pen.translate(x,y);pen.rotate(Math.PI/4);
      pen.strokeStyle='#ffe7b21b';pen.lineWidth=2;pen.strokeRect(-20,-20,40,40);pen.restore();
    }
    for(const x of [64,960]){
      for(const offset of [-43,-34,34,43])fill(gold,x+offset,0,offset%2?3:6,1024);
      for(let y=32;y<1024;y+=64){
        pen.save();pen.translate(x,y);pen.rotate(Math.PI/4);
        pen.strokeStyle=gold;pen.lineWidth=4;pen.strokeRect(-14,-14,28,28);
        fill(gold,-5,-5,10,10);pen.restore();
      }
    }
  }else{
    const base=kind==='walnut'?'#744a34':kind==='timber'?'#b7865b':'#956846';
    fill(base,0,0,1024,1024);
    const plank=(x:number,y:number,len:number,turn=false)=>{
      pen.save();pen.translate(x,y);if(turn)pen.rotate(Math.PI/2);
      fill(random()>.5?'#ffe8aa18':'#260c0015',0,0,len,64);
      fill('#27170960',0,0,len,2);
      for(let i=0;i<55;i++)fill('#ffda951b',random()*len,random()*63,random()*len*.46,random()*1.65);
      pen.restore();
    };
    if(kind==='walnut'){
      for(let y=-8;y<24;y++)for(let x=(y%8)-16;x<24;x+=8){
        plank(x*64,y*64,256);plank((x+5)*64,(y-3)*64,256,true);
      }
    }else for(let i=0;i<16;i++)plank(0,i*64,1024);
  }
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;texture.wrapS=texture.wrapT=RepeatWrapping;texture.anisotropy=4;
  materials.set(kind,texture);return texture;
}
function subtract([x,z,w,d]:Rect,[u,v,a,b]:Rect):Rect[]{
  const l=x-w/2,r=x+w/2,n=z-d/2,s=z+d/2;
  const left=Math.max(l,u-a/2),right=Math.min(r,u+a/2),top=Math.max(n,v-b/2),bottom=Math.min(s,v+b/2);
  if(left>=right||top>=bottom)return [[x,z,w,d]];
  const parts:Rect[]=[[(l+left)/2,z,left-l,d],[(right+r)/2,z,r-right,d],
    [(left+right)/2,(top+n)/2,right-left,top-n],[(left+right)/2,(bottom+s)/2,right-left,s-bottom]];
  return parts.filter(rect=>rect[2]>.0001&&rect[3]>.0001);
}
export function FinishPlane({kind,area,y=.002,cuts=[],across=false}:{kind:Finish;area:Rect;y?:number;cuts?:Rect[];across?:boolean}){
  const signature=area.join(',')+'|'+cuts.join(',');
  const geometry=useMemo(()=>{
    const pos:number[]=[],coords:number[]=[];
    const runner=kind==='runner'||kind==='wool';
    const pitch=kind==='stone'?13:3.6;
    for(const [x,z,w,d] of cuts.reduce<Rect[]>((parts,hole)=>parts.flatMap(part=>subtract(part,hole)),[area])){
      for(const [i,j] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
        const u=x+i*w/2,v=z+j*d/2;
        pos.push(u,y,v);
        if(runner)coords.push(.5+(across?(v-area[1])/area[3]:(u-area[0])/area[2]),(across?u:v)/2.4);
        else coords.push(u/pitch,v/pitch);
      }
    }
    // Keep attributes attached until dispose. Separate R3F primitive children
    // detach before WebGLGeometries can release their position and UV buffers.
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new Float32BufferAttribute(coords,2));
    g.computeVertexNormals();
    return g;
  },[signature,kind,y,across]);
  useLayoutEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh name="finish" receiveShadow geometry={geometry}>
    <meshStandardMaterial map={makeMap(kind)} color="#fffaf4" roughness={kind==='stone'?.37:.84}/>
  </mesh>;
}
