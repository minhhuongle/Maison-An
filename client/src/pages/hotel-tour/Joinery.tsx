import {useMemo,useEffect} from 'react';
import {BoxGeometry,Color,InstancedMesh,MeshStandardMaterial,Object3D} from 'three';
import {level,type Floor} from './building';
import {offices} from './pa01';

const walnut='#563125',oak='#905335',gold='#cb9853',cream='#fff1d8',green='#244b49',navy='#162b40',black='#221c1d';
const palette=[walnut,navy,'#ba753d',green,'#d8ae76',cream];
type Part={id:string;x:number;y:number;z:number;w:number;h:number;d:number;color:string;yaw:number;roll:number};
function fitout(floor:Floor){
  const ceiling=level(floor).height-(floor===6?.29:.283);
  const batches=new Map<string,Part[]>();
  const put=(id:string,x:number,y:number,z:number,w:number,h:number,d:number,color:string,yaw=0,roll=0)=>{
    const key=(id.includes('cornice')?'ceiling/':'')+(color===gold?'brass':color==='#fff5be'?'light':'millwork');
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key)!.push({id,x,y,z,w,h,d,color,yaw,roll});
  };
  for(const o of offices.filter(r=>r.floor===floor)){
    if(o.index===0)continue; // The linen room is fitted out by Interiors.
    const {x,z,w,d,side}=o, id='office/'+o.index+'/';
    const far=z-side*d/2, reach=(u:number)=>far+u*side;
    const back=(key:string,u:number,y:number,dist:number,a:number,b:number,c:number,color:string,angle=0)=>
      put(id+key,x+u,y,reach(dist),a,b,c,color,0,angle);
    // Recessed picture bay. Each jamb projects in front of a stepped arch and relief skyline.
    back('lining',0,1.37,.124,w-.12,2.67,.08,'#efdcba');
    back('recess',0,1.49,.173,2.38,1.96,.03,'#b7c9b8');
    back('river',0,1.14,.196,2.39,.47,.035,'#507776');
    for(let i=0;i<23;i++){
      const a=(i-11)*.098,b=i===14?.81:.17+.31*(.5+.5*Math.sin(i*17.3));
      back('skyline/'+i,a,1.36+b/2,.215,.096,b,.03,i%3?green:'#406364');
      back('reflection/'+i,a,1.24,.223,.066,.03+.11*(i%3),.018,'#b4ae8a');
    }
    // Segmented half-ellipse with the upper reveals recessed behind the bronze bead.
    for(let i=0;i<32;i++){
      const a=Math.PI*i/32,b=Math.PI*(i+1)/32;
      const u=1.21*(Math.cos(a)+Math.cos(b))/2,y=1.99+.245*(Math.sin(a)+Math.sin(b));
      const dx=1.21*(Math.cos(a)-Math.cos(b)),dy=.49*(Math.sin(a)-Math.sin(b));
      back('arch/'+i,u,y,.30,Math.hypot(dx,dy)+.015,.11,.21,walnut,Math.atan2(dy,dx));
      back('inlay/'+i,u,y,.412,Math.hypot(dx,dy)+.008,.023,.018,gold,Math.atan2(dy,dx));
      back('spandrel/'+i,u,(2.68+y)/2,.229,dx+.005,2.68-y,.11,'#efd9b0');
    }
    back('dado',0,.48,.215,2.65,.88,.18,walnut);
    back('sill',0,.94,.29,2.56,.065,.28,gold);
    for(const k of [-1,1]){
      back('jamb/'+k,k*1.21,1.45,.30,.11,1.1,.21,walnut);
      back('bronze/'+k,k*1.21,1.45,.412,.021,1.1,.018,gold);
      back('sconce/'+k,k*1.56,1.77,.24,.12,.61,.14,gold);
      back('shade/'+k,k*1.56,1.88,.33,.21,.32,.16,'#fff5be');
      const shelf=k*(w/2-.97);
      back('case/'+k,shelf,1.68,.22,1.36,1.86,.16,walnut);
      for(const j of [-1,1])back('stile/'+k+'/'+j,shelf+j*.666,1.7,.353,.078,1.94,.31,oak);
      for(let j=0;j<5;j++){
        const y=1.065+j*.375;
        back('shelf/'+k+'/'+j,shelf,y,.365,1.32,.051,.31,oak);
        if(j===4)break;
        for(let i=0;i<10;i++){
          const n=(i+j*13+o.index+10+k)%6;
          if(n===0)continue;
          const h=.17+n*.023;
          back('file/'+k+'/'+j+'/'+i,shelf+(i-4.5)*.119,y+.028+h/2,.394,.101,h,.165,palette[n]);
        }
      }
      const wall=x+k*(w/2-.064);
      const trim=(key:string,depth:number,y:number,v:number,width:number,h:number,length:number,color:string)=>
        put(id+key+'/'+k,wall-k*depth,y,z+v,width,h,length,color);
      trim('plinth',.044,.136,0,.09,.17,d-.12,walnut);
      trim('panels',.027,.51,0,.048,.66,d-.12,oak);
      trim('rail',.048,.87,0,.084,.084,d-.12,walnut);
      trim('bead',.069,.929,0,.039,.022,d-.12,gold);
      for(let i=0;i<7;i++)trim('mullion/'+i,.064,.52,(d-.21)*(i/6-.5),.044,.62,.069,walnut);
      for(const j of [-1,1]){
        const v=j*d*.206,key='board/'+j;
        trim(key,.058,1.76,v,.099,.98,2.08,walnut);
        trim(key+'/border',.111,1.76,v,.023,.92,2.02,gold);
        trim(key+'/felt',.127,1.76,v,.019,.88,1.96,k>0?green:navy);
        for(let i=0;i<5;i++){
          const a=v-.74+i*.365;
          trim(key+'/sheet/'+i,.147,1.82,a,.021,.47,.295,i===o.index%5?'#e4b978':cream);
          for(let l=0;l<3;l++)trim(key+'/ink/'+i+'/'+l,.16,1.95-l*.084,a,.009,.021,.21,green);
        }
      }
      trim('cornice/base',.09,ceiling-.126,0,.18,.19,d-.13,cream);
      trim('cornice/wood',.1,ceiling-.225,0,.2,.038,d-.13,walnut);
      trim('cornice/cove',.197,ceiling-.093,0,.06,.092,d-.19,'#fff5be');
      put(id+'cornice/end/'+k,x,ceiling-.1,z+k*(d/2-.18),w-.22,.2,.24,cream);
      put(id+'cornice/rail/'+k,x,ceiling-.211,z+k*(d/2-.16),w-.26,.026,.23,gold);
      put(id+'cornice/strip/'+k,x,ceiling-.066,z+k*(d/2-.32),w-.42,.06,.07,'#fff5be');
      put(id+'carpet/'+k,x+.604*k,.053,z,.022,.009,d-.2,'#e9c580');
    }
    if(o.index!==0)for(const st of o.stations){
      const {slot,yaw,desk:[u,v,width],seat:[a,b]}=st;
      const name=id+'desk/'+slot+'/';
      const sn=Math.sin(yaw),cs=Math.cos(yaw);
      const item=(key:string,dx:number,y:number,dz:number,l:number,h:number,t:number,col:string,seat=false)=>
        put(name+key,(seat?a:u)+dx*cs+dz*sn,y,(seat?b:v)-dx*sn+dz*cs,l,h,t,col,yaw);
      item('top',0,.76,0,width,.093,.59,oak);
      item('trim',0,.703,0,width-.025,.025,.58,gold);
      item('apron',0,.498,.236,width-.07,.352,.06,navy);
      item('bead',0,.421,.269,width-.1,.019,.013,gold);
      for(const k of [-1,1]){
        item('leg/'+k,k*(width/2-.065),.38,0,.092,.681,.5,navy);
        item('sabot/'+k,k*(width/2-.065),.087,0,.098,.084,.51,gold);
      }
      item('monitor/base',0,.829,.085,.345,.032,.146,black);
      item('monitor/post',0,.935,.09,.068,.196,.058,black);
      item('monitor',0,1.18,.117,.74,.427,.073,navy);
      item('keyboard',0,.82,.45,.447,.021,.138,black,true);
      for(let j=0;j<3;j++)for(let i=0;i<11;i++)item('key/'+i+'/'+j,(i-5)*.039,.835,.45+(j-1)*.04,.033,.009,.031,'#887d70',true);
      item('notes',-.411,.823,.506,.194,.03,.18,cream,true);
      item('footrest',0,.236,.261,.473,.057,.22,walnut,true);
      for(const k of [-1,1])item('foot/'+k,.19*k,.11,.261,.051,.223,.21,navy,true);
      put(name+'cornice/rim',u,ceiling-.021,v,.26,.034,.26,gold);
      put(name+'cornice/light',u,ceiling-.042,v,.193,.014,.193,'#fff5be');
    }
  }
  // Keep public corridors open; continue the wall rhythm outside the office doors.
  if(floor===1)for(const o of offices.filter(o=>o.floor===1)){
    for(const sign of [-1,1]){
      const x=o.x+sign*2.11,z=o.door[1]+o.side*.1;
      put('hall/'+o.index+'/'+sign,x,.43,z,2.73,.77,.053,oak);
      put('rail/'+o.index+'/'+sign,x,.85,z,2.75,.052,.072,gold);
    }
  }
  for(const k of [-1,1]){
    if(floor===1||floor===6){
      const x=floor===1?k*10.585:k*10.476;
      for(let j=0;j<5;j++)put('lobby/'+k+'/'+j,x,1.44,-3+j*1.85,.058,2.8,.119,walnut);
      put('rail/'+k,x,.84,.6,.071,.061,9.25,gold);
    }
  }
  return [...batches].map(([name,parts])=>{
    const material=new MeshStandardMaterial({roughness:name.endsWith('brass')?.34:.81,metalness:name.endsWith('brass')?.43:0,
      emissive:name.endsWith('light')?'#ffd583':'#120905',emissiveIntensity:name.endsWith('light')?.85:.19});
    const mesh=new InstancedMesh(new BoxGeometry(),material,parts.length);
    mesh.name='joinery/'+floor+'/'+name;
    mesh.userData.ids=parts.map(p=>p.id);
    const obj=new Object3D();
    parts.forEach((p,i)=>{
      obj.position.set(p.x,p.y,p.z);obj.rotation.set(0,p.yaw,p.roll,'YXZ');obj.scale.set(p.w,p.h,p.d);obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,new Color(p.color));
    });
    mesh.computeBoundingSphere();
    return mesh;
  });
}
export function Joinery({floor,cut}:{floor:Floor;cut:boolean}){
  const parts=useMemo(()=>fitout(floor),[floor]);
  useEffect(()=>()=>{for(const mesh of parts){mesh.dispose();mesh.geometry.dispose();(mesh.material as MeshStandardMaterial).dispose();}},[parts]);
  return <>{parts.map(mesh=><primitive key={mesh.name} object={mesh} visible={!cut||!mesh.name.includes('/ceiling/')}/>)}</>;
}
