import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {InstancedMesh,Object3D,Color} from 'three';
import {SetPieces,type Pieces} from './SetPieces';
import {seasons,type Season} from './estate';
const petals=['#f696b6','#eb4e34','#df8424','#f7faff'];
export function SeasonalWildlife({season}:{season:Season}){
 const index=seasons.indexOf(season),winter=index===3;
 const o=useMemo(()=>new Object3D(),[]),tint=useMemo(()=>new Color(),[]);
 const batch=useRef<InstancedMesh>(null);
 const build=useMemo(()=>(p:Pieces)=>{
  for(const x of [-11,-4,4,11]){
   p.add('drum',[x,1.25,16.4],[.22,2.5,.22],'#72503b');
   for(let i=0;i<24;i++){
    const a=i*2.4,r=.3+Math.sqrt(i/24);
    p.ball(x+r*Math.cos(a),3.61-r+Math.sin(i*1.75)*.28,16.4+r*Math.sin(a),.9,i%3?petals[index]:winter?'#dce8f2':index===2?'#b34922':'#739350');
   }
  }
  if(winter)for(const x of [-8,7]){
   p.add('ball',[x,.125,16.22],[4.2,.16,1.12],'#eff6ff');
   p.add('ball',[x,.91,16.2],[1.24,.74,.57],'#955337');
   p.ball(x+.49,1.44,16.19,.55,'#d99a53');p.ball(x+.76,1.4,16.19,.16,'#f44336',true);
   for(const k of [-1,1]){
    for(const t of [-1,1])p.add('drum',[x+k*.33,.47,16.19+t*.14],[.12,.86,.12],'#704329');
    for(let t=0;t<3;t++)p.ball(x+.48+t*.09,1.76+t*.14,16.19+k*(.17+.1*t),.17,'#ffd98b',true);
   }
  }
 },[index,winter]);
 useFrame(({clock})=>{
  const mesh=batch.current;if(!mesh)return;
  const t=clock.elapsedTime;
  let n=0;
  function put(x:number,y:number,z:number,w:number,h:number,d:number,c:string,angle=0){
   o.position.set(x,y,z);o.rotation.set(0,0,angle);o.scale.set(w,h,d);o.updateMatrix();
   mesh!.setMatrixAt(n,o.matrix);mesh!.setColorAt(n++,tint.set(c));
  }
  for(let i=0;i<(winter?0:16);i++){
   const a=i*5.47+t*(.6+i%3*.12),bird=index>0&&i%2===0,bee=!index&&i%3===0;
   const x=bird?Math.sin(a*.47)*12:-7+Math.cos(a)*2.22,y=(bird?4.65:1.69)+Math.sin(i+a*1.62)*.69,z=14.1+Math.sin(a)*1.31;
   const c=bird?winter?'#ffffff':'#354154':bee?'#f4b33d':index===1?'#83f3ed':index===2?'#d89237':['#ffdf31','#f5a3cf','#fff9dd'][i%3];
   put(x,y,z,.095,.09,index===1?.42:.22,bee?c:'#423833');
   if(bee)put(x,y,z,.106,.098,.062,'#47321c');
   if(bird)put(x,y,z+.13,.088,.061,.091,'#f7c257');
   if(index===1&&!bird)for(const k of [-1,1])put(x+.115*k,y,z-.11,.22,.025,.064,'#bbeedd',k*Math.sin(t*20+i));
   const w=bird?.4:bee?.115:.195,beat=Math.sin(t*(bird?7:20)+i);
   for(const k of [-1,1])put(x+k*w*.47,y+beat*w*.28,z,w,.046,bee?.065:.17,bee?'#fffcda':c,k*beat);
  }
  mesh.count=n;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 });
 return <group name={'season/'+season}><SetPieces build={build} name="bloom"/>
  <instancedMesh ref={batch} args={[undefined,undefined,176]} frustumCulled={false}><icosahedronGeometry args={[.5,0]}/><meshStandardMaterial/></instancedMesh>
 </group>
}
