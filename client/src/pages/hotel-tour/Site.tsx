import {Component,useMemo,type ReactNode} from 'react';
import {useFrame} from '@react-three/fiber';
import {Plane,Quaternion,Vector3,type Material,type Mesh} from 'three';
import {SITE_SCALE,FLOOR_CONFIG,PLAN_BOUNDS,level,roofFloor} from './building';
import {SetPieces,type Pieces} from './SetPieces';

// Cut just inside the south facade, beyond reception and the last PA01 bed.
// Recess the two podium slabs above reception. A single deep cut would
// remove the south guest wing, a shallow one hides the desks below.
const cutDepth=(id:number)=>id===6||id===7?-.58:5.52;
function sectionEdges(p:Pieces){
  // Separate from wall batches. Close the exposed slab edges, not the view.
  const {width}=PLAN_BOUNDS,top=level(roofFloor).elevation;
  for(const {id,elevation:y} of FLOOR_CONFIG){
    if(id===roofFloor||id===1)continue;
    const cutZ=cutDepth(id);
    p.add('box',[0,y-.12,cutZ],[width,.25,.25],'#f4dfb8');
    p.add('box',[0,y+.83,cutZ+.06],[width,.074,.09],'#9c6835');
    for(let i=-11;i<=11;i++)p.add('box',[i*width/22,y+.4,cutZ+.06],[.05,.83,.06],'#805b39');
  }
  // The RF cantilever is supported even when the façade is removed.
  for(const side of [-1,1]){
    const x=side*12.1;
    p.add('box',[x,top/2,5.45],[.48,top,.48],'#e4ceaa');
    p.add('box',[x,top-.29,.65],[.57,.48,10.6],'#c5a273');
    p.add('box',[side*12.98,top+1.22,-9],[.09,.08,29.5],'#af804a');
  }
}

// Controllers, collision, navigation and seating stay in plan space. Convert the
// optical axis at the draw boundary and restore before the next controller tick.
export function Site({children,section,localCut}:{children:ReactNode;section?:boolean;localCut?:boolean}){
 // A material can also be used by the garden or cars. Install the plane only
 // during each interior draw, restoring even materials shared across groups.
 const south=useMemo(()=>new Map(FLOOR_CONFIG.map(({id})=>
   ['floor/'+id,[new Plane(new Vector3(0,0,-1),cutDepth(id)*SITE_SCALE)]])),[]);
 const hooks=useMemo(()=>{
   const originals=new WeakMap<Mesh,{before:Mesh['onBeforeRender'];after:Mesh['onAfterRender']}>();
   const active:Mesh[]=[];
   const sections=new WeakMap<Mesh,Plane[]>();
   let current:Plane[];
   let drawing:Material|undefined,planes:Material['clippingPlanes']=null;
   // Three draws synchronously. Reuse one pair of callbacks across all meshes.
   function before(this:Mesh,...args:Parameters<Mesh['onBeforeRender']>){
     originals.get(this)!.before.apply(this,args);
     drawing=args[4];planes=drawing.clippingPlanes;drawing.clippingPlanes=sections.get(this)!;
   }
   function restore(){
     if(drawing)drawing.clippingPlanes=planes;
     drawing=undefined;planes=null;
   }
   function after(this:Mesh,...args:Parameters<Mesh['onAfterRender']>){
     restore();
     originals.get(this)!.after.apply(this,args);
   }
   const hook=(object:import('three').Object3D)=>{
     const mesh=object as Mesh;
     if(!mesh.isMesh||mesh.onBeforeRender===before)return;
     const original=originals.get(mesh);
     if(original?.before!==mesh.onBeforeRender||original.after!==mesh.onAfterRender)
       originals.set(mesh,{before:mesh.onBeforeRender,after:mesh.onAfterRender});
     sections.set(mesh,current);
     active.push(mesh);
     mesh.onBeforeRender=before;mesh.onAfterRender=after;
   };
   function clear(){
     restore();
     for(const mesh of active){
       const original=originals.get(mesh)!;
       mesh.onBeforeRender=original.before;mesh.onAfterRender=original.after;
     }
     active.length=0;
   }
   function bind(floor:import('three').Object3D){
     const planes=south.get(floor.name);
     if(!planes)return;
     current=planes;
     floor.traverseVisible(hook);
   }
   return {bind,clear};
 },[south]);
 const [p,d,q]=useMemo(()=>[new Vector3(),new Vector3(),new Quaternion()] as const,[]);
 useFrame(({gl,camera,scene})=>{
  p.copy(camera.position);q.copy(camera.quaternion);
  const s=SITE_SCALE;
  camera.getWorldDirection(d);
  camera.position.set(p.x*s,p.y,p.z*s);
  camera.lookAt(d.x*s+camera.position.x,d.y+p.y,d.z*s+camera.position.z);
  const local=gl.localClippingEnabled;
  try{
   if(section||localCut)gl.localClippingEnabled=true;
   if(section){
     const hotel=scene.getObjectByName('hotel-interiors');
     // RF uses the original deck, coping, rails and water, all in the same
     // coordinate frame as the city actors. Never bind the wall plane to RF.
     if(hotel?.visible)for(const floor of hotel.children){
       if(floor.userData.wallSection)hooks.bind(floor);
     }
   }
   if(!gl.getContext().isContextLost())gl.render(scene,camera);
  }finally{
   if(section)hooks.clear();
   gl.localClippingEnabled=local;
   // Keep matrixWorld for pointer raycasts between frames.
   camera.position.copy(p);camera.quaternion.copy(q);
  }
 },1);
 return <group name="AURELIA GRAND SAIGON · site" scale={[SITE_SCALE,1,SITE_SCALE]}>{children}
  {section&&<SetPieces name="hotel/section-balustrades" build={sectionEdges} alwaysVisible/>}
 </group>
}

export class ExteriorBoundary extends Component<{name:string;children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(error:Error){console.warn('AURELIA GRAND SAIGON · '+this.props.name,error.message)}
 render(){return this.state.failed?null:this.props.children}
}
