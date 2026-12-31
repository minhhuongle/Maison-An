import {MathUtils,Vector3} from 'three';
import {SITE_SCALE} from './building';
import {WORLD_BOUNDS as city} from './transit';

export const tourLens={far:32000,fogStart:3400,fogEnd:24000,maxDistance:4200,fov:50};

// Work in plan coordinates like OrbitControls. Site scales X/Z, but not Y,
// at draw time. Account for the left rail and the nearer edge of the map.
export function fitCity(eye:Vector3,aim:Vector3,aspect:number,railFraction:number){
  const rail=MathUtils.clamp(railFraction,0,.4);
  const halfX=(city.east-city.west)*SITE_SCALE/2;
  const halfZ=(city.south-city.north)*SITE_SCALE/2;
  const tan=Math.tan(MathUtils.degToRad(tourLens.fov/2));
  const pitch=MathUtils.degToRad(14);
  const depth=halfZ*Math.sin(pitch)+30;
  const distance=depth+1.045*Math.max(halfZ,halfX/(Math.max(.24,aspect)*(1-rail)))/tan;
  const shift=rail*aspect*tan*distance/SITE_SCALE;
  aim.set((city.west+city.east)/2-shift,1,(city.south+city.north)/2);
  eye.set(aim.x,aim.y+distance*Math.cos(pitch),aim.z+distance*Math.sin(pitch)/SITE_SCALE);
}

const directions=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','q','e']);
export class TourMotion {
  private keys=new Set<string>();
  private shift=false;
  private offset=new Vector3();
  private forward=new Vector3();
  clear(){
    this.keys.clear();
    this.shift=false;
  }
  press(key:string,boost:boolean,repeat:boolean){
    if(key==='shift'){this.shift=true;return false;}
    if(!directions.has(key))return false;
    // A repeating key from a previous role or tab cannot start a new move.
    if(!repeat)this.keys.add(key);
    this.shift=boost;
    return true;
  }
  release(key:string){
    if(key==='shift')this.shift=false;
    this.keys.delete(key);
  }
  private down(a:string,b=a){return Number(this.keys.has(a)||this.keys.has(b));}
  move(eye:Vector3,target:Vector3,delta:number){
    if(!this.keys.size||!Number.isFinite(delta)||delta<=0)return false;
    const along=this.down('w','arrowup')-this.down('s','arrowdown');
    const right=this.down('d','arrowright')-this.down('a','arrowleft');
    const lift=this.down('e')-this.down('q');
    const f=this.forward.subVectors(target,eye).setY(0).normalize();
    const speed=MathUtils.clamp(eye.distanceTo(target)*.58,7,115)*(this.shift?2.8:1);
    this.offset.set(f.x*along-f.z*right,lift,f.z*along+f.x*right)
      .normalize().multiplyScalar(speed*Math.min(.12,delta));
    eye.add(this.offset);
    target.add(this.offset);
    // When the aim reaches street level, let Q continue to lower the boom.
    target.y=Math.max(.8,target.y);
    eye.y=Math.max(1.05,target.y+.1,eye.y);
    return true;
  }
  constrain(eye:Vector3,target:Vector3){
    // Move both ends by the same correction. Never pull the camera back
    // to a landmark or change its orbit radius when a pan reaches the edge.
    this.offset.set(
      MathUtils.clamp(target.x,city.west-24,city.east+24)-target.x,
      MathUtils.clamp(target.y,.8,700)-target.y,
      MathUtils.clamp(target.z,city.north-24,city.south+24)-target.z
    );
    eye.add(this.offset);target.add(this.offset);
  }
}
