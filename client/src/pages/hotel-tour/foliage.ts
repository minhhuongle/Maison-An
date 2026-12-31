import {Color,InstancedMesh,type Object3D} from 'three';
import {seasons,type Season} from './estate';
const palette=[
 ['#ffe0eb','#ffa6bc','#85bb6a','#dd7f99'],
 ['#226243','#317243','#c93627','#7fa854'],
 ['#fea628','#c74319','#e47322','#ffcb54'],
 ['#fffefa','#d9e8f6','#bfcfdf','#eef5fa']
];
const lawn=['#99bf6a','#5d9d45','#da983c','#ebf3ff'];
const saved=new WeakMap<InstancedMesh,Float32Array>();
export function tintPlant(color:string,i:number,season:Season){
 const n=seasons.indexOf(season);
 if(['#336b45','#72a651'].includes(color))return palette[n][i%4];
 if(['#687b50','#739065','#889659','#578165','#73ab58','#304841'].includes(color))return lawn[n];
 return color;
}
// Preserve base colours on the mesh, never clone materials or textures on a season change.
export function colourGarden(root:Object3D,season:Season){
 const n=seasons.indexOf(season),tint=new Color();
 root.traverse(obj=>{
  if(!(obj instanceof InstancedMesh)||!obj.instanceColor)return;
  if(!['Lawns','Flower beds','Shade trees','Promenade','Garden furniture'].includes(obj.name))return;
  const colors=obj.instanceColor;
  let base=saved.get(obj);
  if(!base){base=new Float32Array(colors.array);saved.set(obj,base);}
  colors.array.set(base);
  for(let i=0;i<obj.count;i++){
    if(obj.name==='Garden furniture'&&tint.fromArray(base,i*3).getHexString()!=='2c6340')continue;
    if(obj.name==='Promenade'&&n!==3)continue;
    const c=obj.name==='Promenade'?'#ffffff':obj.name==='Lawns'?lawn[n]:palette[n][i%4];
    obj.setColorAt(i,tint.set(c));
  }
  colors.needsUpdate=true;
 });
}
