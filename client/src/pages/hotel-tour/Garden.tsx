import { useEffect, useLayoutEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, Color, DoubleSide, Float32BufferAttribute,
  Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PlaneGeometry, SphereGeometry, TubeGeometry, QuadraticBezierCurve3, Vector3,
} from 'three';
import { fixtures } from './building';
import { borders, gardenBench, gardenLawn, gardenPaths, lanterns, shadeTrees } from './gardenLayout';
import { lighting, type Lighting } from './showcaseState';
import { seeded, surfaceTexture, tileGround } from './gardenMaterials';
import type { Journey } from './journey';

type Item = [x:number,y:number,z:number,w:number,h:number,d:number,color:string,yaw?:number];
type Paint = MeshStandardMaterial | MeshBasicMaterial;
const tau = Math.PI*2;
const colors = ['#146445','#226849','#337942','#469449','#43864b','#5da053','#719f3c','#92b957'];
const sides = [-1,1];

function batch(root:Group,name:string,geometry:BufferGeometry,items:Item[],material:Paint) {
  const mesh=new InstancedMesh(geometry,material,items.length);
  const object=new Object3D(),color=new Color();
  mesh.name=name;
  items.forEach(([x,y,z,w,h,d,tint,yaw=0],index)=>{
    object.position.set(x,y,z);
    object.rotation.set(0,yaw,0);
    object.scale.set(w,h,d);
    object.updateMatrix();
    mesh.setMatrixAt(index,object.matrix);
    mesh.setColorAt(index,color.set(tint));
  });
  mesh.computeBoundingSphere();
  mesh.receiveShadow=material instanceof MeshStandardMaterial;
  root.add(mesh);
  return mesh;
}

function plantWind(material:MeshStandardMaterial,clock:{value:number},subject:Vector3) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.gardenTime=clock;
    shader.uniforms.gardenSubject={value:subject};
    shader.vertexShader='uniform float gardenTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 anchor=instanceMatrix[3].xyz;
      float breeze=sin(anchor.x*.42+anchor.z*.24+gardenTime*1.25);
      transformed.x+=breeze*.043*(.5+position.y);
      transformed.z+=cos(anchor.z+gardenTime*.94)*.022;
    `);
    // Only thin the part of a crown directly between the camera and the guest.
    // Use screen-space stippling at the rim to avoid transparent sorting and
    // keep every other leaf, the tree's shadow and the other views unchanged.
    shader.fragmentShader='uniform vec3 gardenSubject;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(gardenSubject.y>0.0){
        vec3 focus=(viewMatrix*vec4(gardenSubject,1.)).xyz;
        if(focus.z < -.2 && -vViewPosition.z > focus.z){
          vec2 offset=vViewPosition.xy*focus.z/vViewPosition.z-focus.xy;
          float edge=smoothstep(.72,1.08,length(offset));
          float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          if(edge<=noise)discard;
        }
      }
    `);
  };
}

// The same plant positions serve all detail levels. Only the leaf meshes and
// small blossoms change. Keep the arrival axis and both vehicular lanes open.
export function createGarden(low:boolean,forecourt:boolean) {
  const root=new Group(),random=seeded(84);
  root.name='Aurelia garden';
  const clock={value:0};
  const solid:Item[]=[],grass:Item[]=[],paving:Item[]=[],canopy:Item[]=[],beds:Item[]=[],flowers:Item[]=[];
  const lamps:Item[]=[],shades:Item[]=[],pools:Item[]=[],halos:Item[]=[];
  const white='#ffffff',wood='#975e34',brass='#bb9551',iron='#28383a';
  const shadow=(x:number,z:number,y:number,w:number,d:number)=>{
    shades.push([x,y,z,w,1,d,white]);
  };
  function turf(x:number,z:number,w:number,d:number,y=.056){
    grass.push([x,y-.03,z,w,.06,d,'#73ab58']);
  }
  function path(x:number,z:number,w:number,d:number,y=.083){
    paving.push([x,y-.04,z,w,.08,d,white]);
  }
  function tree(x:number,z:number,h:number,y=.056) {
    const r=h*.19;
    solid.push([x,y+h*.34,z,h*.069,h*.71,h*.069,wood]);
    shadow(x+.28,z-.25,y+.009,h*.97,h*.75);
    shadow(x,z,y+.012,h*.38,h*.34);
    for(let i=0;i<8;i++){
      const angle=i*2.39996+x+z;
      const radius=h*(i<5?.22:.094),size=r*(.95+.24*random());
      canopy.push([x+Math.cos(angle)*radius,y+h*(i<5?.68:.89)+r*.4*Math.sin(angle),z+Math.sin(angle)*radius,
        size,size*1.08,size*.95,colors[i],angle]);
    }
  }
  function hedge(x:number,z:number,w:number,d:number,flowering=false,y=.056) {
    const count=Math.max(2,Math.ceil(Math.max(w,d)/.34));
    solid.push([x,y+.135,z,w,.27,d,'#2c6340']);
    shadow(x+.07,z-.06,y+.01,w+.98,d+.84);
    for(let i=0;i<count;i++){
      const shift=(i+.5)/count-.5;
      const a=x+(w>d?w*shift:0),b=z+(w>d?0:d*shift),height=y+.27+.084*random();
      beds.push([a,height,b,.31,.21,.29,colors[2+i%4],i*.68]);
      if(flowering) for(let j=0;j<3;j++){
        flowers.push([a+Math.sin(i*3+j*1.8)*.16,height+.2+.028*Math.cos(i*5+j),b+.13*Math.cos(i+j),.069,.065,.061,
          ['#ff934c','#cd4e54','#fff1b4'][j]]);
      }
    }
  }
  function lamp(x:number,z:number,y:number,scale=1,existing=false){
    const top=y+1.37*scale;
    if(!existing){
      solid.push([x,y+.12,z,.23,.24,.23,iron],[x,y+.68*scale,z,.077,1.36*scale,.077,iron],
        [x,top-.18,z,.23,.075,.23,brass],[x,top+.185,z,.29,.08,.29,iron],[x,top+.246,z,.12,.06,.12,brass]);
      lamps.push([x,top,z,.174,.32,.174,'#ffd287']);
    }
    pools.push([x,y+.026,z,4.44*scale,1,3.84*scale,'#ffc165']);
    halos.push([x,top,z,1.37,1.37,1,'#ffc263']);
  }
  function seat(x:number,z:number,dir:number){
    for(const k of sides)solid.push([x+.76*k,.303,z,.122,.47,.49,iron]);
    for(let j=0;j<3;j++)solid.push([x,.54,z+(j-1)*.171,1.93,.08,.146,'#bd8349']);
    for(let j=0;j<2;j++)solid.push([x,.706+j*.198,z-dir*.25,1.93,.16,.08,'#aa6d3c']);
    shadow(x,z,.096,2.65,1.41);
  }
  // Extend the central stone walk past the original edge of the drop-off.
  // Public planting stays outside the PA01 playable rectangle.
  turf(...gardenLawn);
  for(const [x,z,w,d] of gardenPaths)path(x,z,w,d,d>5?.092:.083);
  turf(0,24.22,91,3.91);
  path(0,22.97,91,1.32);
  for(let i=-3;i<=3;i++)path(13*i,24.22,2.18,3.91,.089);
  for(const side of sides){
    for(const [x,z,k] of lanterns)lamp(side*x,z,.056,k);
    for(const [x,z,w,d] of borders)hedge(side*x,z,w,d,true);
    for(const [x,z,h] of shadeTrees)tree(side*x,z,h);
    seat(side*gardenBench[0],gardenBench[1],1);
    for(let i=0;i<3;i++) {
      const mid=side*(i*13+6.5);
      tree(mid-side*2.9,24.53,2.84+random()*.62);
      tree(mid+side*2.75,24.87,2.75+random()*.55);
      hedge(mid,25.62,4.73,.45,true);
      seat(mid,24.08,-1);
      lamp(mid+side*4.43,23.88,.056,1.26);
    }
    // Side gardens beyond the two side streets.
    const x=side<0?-23.04:25.28;
    const midZ=side<0?9.49:5.08,length=side<0?16.16:24.98,width=side<0?3.59:7.96;
    turf(x,midZ,width,length);
    path(x,midZ,1.32,length);
    path(x,4,width,1.51,.087);
    for(const k of sides)for(let i=0;i<5;i++){
      const z=side<0&&k>0&&i===0?-3.34:i*4.49-5.01;
      if(Math.abs(z-4)<1||side<0&&z<1)continue;
      tree(x+k*(side<0?1.28:2.31),z,3.35+.81*random());
    }
    for(const z of [-2.4,10.55]) {
      if(side<0&&z<1)continue;
      hedge(x-(side<0?1.29:2.01)*side,z,.54,3.58);
      lamp(x+1.02*side,z,.056,1.56);
    }
    // Verge between the hotel boundary and the street.
    for(const z of [-6.7,-1,4.36,7.42]){
      // Leave both curb cuts open, including the exit round the fountain.
      // The rear west offices reach x=-23.6 and start at z=-4.96.
      const verge=side===-1&&z< -4?-3.68:z;
      hedge(side*13.98,verge,.49,z>7?1.64:verge!==z?1.82:3.9,true,.052);
      tree(side*13.98,verge,2.45+random()*.52,.052);
    }
  }
  // River walk, keeping the rear service road and its door clear.
  turf(10.72,-16.61,6.72,5.72);
  path(10.72,-16.84,6.72,1.44);
  for(const x of [8.86,12.45])tree(x,-15.07,3.51);
  for(const x of [-40,-35,36,41])tree(x,-18.21,3.4);
  if(forecourt) {
    const [fx,fz,fw,fd]=fixtures.arrival[0];
    // Continuous surface underneath the PA01 carpet, flush with the vehicle lane.
    path(0,10.23,4.55,3.82,.055);
    for(const side of sides){
      // Respect the footprint of the existing palms. Paths finish at the old carpet and portico.
      turf(side*8.74,6.62,9.8,1.49,.057);
      path(side*8.675,7.9,9.76,1.04,.084);
      hedge(side*5.36,5.91,2.38,.36,true);
      hedge(side*8.34,5.91,2.14,.37,true);
      hedge(side*11.63,5.91,1.66,.37,true);
      tree(side*9.77,5.91,2.7,.057);
      tree(side*12.83,6.7,3.13,.057);
      for(const x of [6.46,10.42])shadow(x*side,6.61,.074,2.49,1.38);
      for(const x of [3.9,6.6,11.3])lamp(x*side,7.61,.086,.87,true);
      for(let i=0;i<2;i++)solid.push([side*(11.28+i*1.22),.057,-.38,.086,.056,15.8,'#dac397']);
      for(const z of [-6,-1.8,2.5,5.5])lamp(side*12.44,side===-1&&z===-6?-4.35:z,.07);
      solid.push([side*2.31,.047,10.23,.065,.014,3.66,brass]);
      pools.push([side*1.04,.061,9.36,3.22,1,3.4,'#ffca75']);
      for(const z of [6.19,8.65])halos.push([side*2.32,2.23,z,1.24,1.12,1,'#ffbb64']);
    }
    // Lawn islands fit between the parked cars and stay out of the moving lane.
    turf(8.78,8.63,9.27,.39,.061);
    turf(-5.54,8.63,2.85,.39,.061);
    turf(3.78,11.11,2.54,1.61,.061);
    turf(8.54,11.33,1.59,1.17,.061);
    turf(-12.09,11.72,2.96,.65,.059);
    turf(12.71,11.09,1.67,1.67,.059);
    for(const [x,z,w,d] of fixtures.arrival.slice(5,7))shadow(x,z,.096,w*1.48,d*1.56);
    pools.push([fx,.352,fz,fw*.95,1,fd*.95,'#6be9f2']);
  }

  const lawn=new MeshStandardMaterial({roughness:.99});
  const stone=new MeshStandardMaterial({roughness:.87});
  tileGround(lawn,'grass');tileGround(stone,'stone');
  batch(root,'Lawns',new BoxGeometry(),grass,lawn);
  batch(root,'Promenade',new BoxGeometry(),paving,stone);
  const woodwork=batch(root,'Garden furniture',new BoxGeometry(),solid,new MeshStandardMaterial({roughness:.82}));
  woodwork.castShadow=true;
  const leaves=new MeshStandardMaterial({roughness:.95,flatShading:true});
  const subject=new Vector3();
  plantWind(leaves,clock,subject);
  const trees=batch(root,'Shade trees',new IcosahedronGeometry(1,low?0:1),canopy,leaves);
  trees.castShadow=true;
  const planting=low?beds.concat(flowers.filter((_,i)=>i%3===0)):beds.concat(flowers);
  batch(root,'Flower beds',new IcosahedronGeometry(1,0),planting,new MeshStandardMaterial({roughness:.96,flatShading:true}));
  const falloff=surfaceTexture('falloff');
  const poolMaterial=new MeshBasicMaterial({map:falloff,transparent:true,depthWrite:false,blending:AdditiveBlending});
  const haloMaterial=poolMaterial.clone();
  haloMaterial.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
      mvPosition.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
      gl_Position=projectionMatrix*mvPosition;
    `);
  };
  const lampMaterial=new MeshBasicMaterial();
  const flat=()=>new PlaneGeometry().rotateX(-Math.PI/2);
  batch(root,'Contact shadows',flat(),shades,new MeshBasicMaterial({color:'#0c2a21',transparent:true,opacity:.48,map:falloff,depthWrite:false}));
  batch(root,'Warm pools',flat(),pools,poolMaterial).renderOrder=2;
  batch(root,'Lantern glass',new BoxGeometry(),lamps,lampMaterial);
  batch(root,'Lantern halos',new PlaneGeometry(),halos,haloMaterial).renderOrder=3;
  const water=forecourt?fountain(root,low):null;
  const mix=(amber:number)=>{
    const strength=Math.max(0,Math.min(1,(amber-.3)/.85));
    poolMaterial.opacity=strength*.57;
    haloMaterial.opacity=strength*.81;
    lampMaterial.color.setScalar(.67+strength*1.84);
    lawn.color.setScalar(1-.52*strength);
    stone.color.setScalar(1-.59*strength);
    leaves.color.setScalar(1-.42*strength);
  };
  return {root,mix,subject,advance(seconds:number){
    clock.value=seconds;
    water?.(seconds);
  },dispose(){
    root.traverse(node=>{
      if(!(node instanceof Mesh))return;
      if(node instanceof InstancedMesh)node.dispose();
      node.geometry.dispose();
      node.material.dispose();
    });
    falloff.dispose();
    lawn.map?.dispose();stone.map?.dispose();
  }};
}

function fountain(root:Group,low:boolean){
  const [x,z,w,d]=fixtures.arrival[0];
  const streams=low?6:10;
  const geometry=new BufferGeometry(),vertices:number[]=[];
  const arcs:QuadraticBezierCurve3[]=[];
  for(let j=0;j<streams;j++){
    const a=tau*j/streams, dx=Math.sin(a),dz=Math.cos(a);
    // A projectile under uniform gravity, ending inside the elliptical basin.
    const from=new Vector3(x+dx*.22,.765,z+dz*.22);
    const end=new Vector3(x+dx*w*.39,.328,z+dz*d*.36);
    const arc=new QuadraticBezierCurve3(from,from.clone().lerp(end,.5).setY(1.31),end);
    arcs.push(arc);
    const tube=new TubeGeometry(arc,low?10:16,.013,4,false);
    const raw=tube.toNonIndexed();
    const position=raw.getAttribute('position');
    for(let k=0;k<position.count;k++)vertices.push(position.getX(k),position.getY(k),position.getZ(k));
    tube.dispose();raw.dispose();
  }
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  const jets=new Mesh(geometry,new MeshBasicMaterial({color:'#b3e6e1',transparent:true,opacity:.71,side:DoubleSide}));
  jets.name='Fountain jets';root.add(jets);
  const drops=new InstancedMesh(new SphereGeometry(.022,5,4),new MeshBasicMaterial({color:'#d6f9ee'}),streams*4);
  drops.name='Fountain droplets';drops.frustumCulled=false;root.add(drops);
  const particle=new Object3D();
  return (time:number)=>{
    for(let j=0;j<drops.count;j++){
      const t=(time*1.46+Math.floor(j/streams)*.25+j%streams*.37)%1;
      arcs[j%streams].getPoint(t,particle.position);
      particle.scale.setScalar(.75+t*.72);particle.updateMatrix();drops.setMatrixAt(j,particle.matrix);
    }
    drops.instanceMatrix.needsUpdate=true;
  };
}

export function Garden({world,preset,low,forecourt,trackGuest}:{world:Journey;preset:Lighting;low:boolean;forecourt:boolean;trackGuest:boolean}){
  const garden=useMemo(()=>createGarden(low,forecourt),[low,forecourt]);
  const reduced=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)'),[]);
  useEffect(()=>()=>garden.dispose(),[garden]);
  const previous=useMemo(()=>({time:-1}),[garden]);
  useFrame(()=>{
    const [x,z]=world.actor.at;
    garden.subject.set(x,trackGuest?world.actor.y+.8:0,z);
    const seconds=reduced.matches?0:world.staffSeconds;
    if(previous.time===seconds)return;
    previous.time=seconds;garden.advance(seconds);
  });
  useLayoutEffect(()=>{garden.mix(lighting[preset].amber);},[garden,preset]);
  return <primitive object={garden.root}/>;
}
