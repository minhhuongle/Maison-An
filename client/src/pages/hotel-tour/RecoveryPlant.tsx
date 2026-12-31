import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Color,Group,InstancedMesh,Object3D,Vector3} from 'three';
import {SetPieces,type Pieces} from './SetPieces';
import {binBay,sanitationWorkers,serviceLane,pickup,plant} from './sanitation';
import type {Journey} from './journey';

const steel='#243d52',teal='#10796e',pale='#d3e1e3',gold='#ffb326',alloy='#94b1bc';
const zones=[
  [16.5,'01 · TIẾP NHẬN & CÂN ĐO','#0c827b'],
  [5.5,'02 · PHÂN LOẠI & TIỀN XỬ LÝ','#2463a2'],
  [-5.5,'03 · ĐIỆN RÁC & TÁI CHẾ','#c6581e'],
  [-16.5,'04 · KHÍ THẢI & NƯỚC RỈ RÁC','#386e89']
] as const;

function kit(p:Pieces){
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>p.add('box',[x,y,z],[w,h,d],c);
  const pipe=(x:number,y:number,z:number,d:number,h:number,c:string,axis:'x'|'y'|'z'='y')=>
    p.add('drum',[x,y,z],[d,h,d],c,[axis==='z'?Math.PI/2:0,0,axis==='x'?Math.PI/2:0]);
  return {box,pipe};
}
function apron(p:Pieces){
  const {box}=kit(p);
  box(0,.025,88.68,287,.11,6.88,'#99acb1');
  box(9,.03,83.9,3.4,.11,3.1,pale);
  box(0,.033,100.74,45,.17,18.48,pale);
  for(const k of [-1,1])box(142*k,.03,81.65,1.56,.11,7.8,pale);
  for(let i=-9;i<=9;i++)box(i*1.78,.12,85.47,.97,.03,.074,pale);
  for(let i=0;i<5;i++)box(9,.079,80+i*.6,2.7,.024,.35,pale);
  for(let i=0;i<sanitationWorkers;i++){
    const x=binBay(i),j=serviceLane(i),target=pickup(i);
    box((target+x)/2,.086,j,Math.abs(target-x)+1.7,.009,1.18,'#82989c');
    for(let m=1;m<=3;m++)box(x+(target-x)*m/3.2,.096,j,.31,.014,1.13,gold);
    // Scales and recessed sealed hatches feeding the common receiving plenum.
    p.add('box',[x,.114,92.04],[2.39,.045,.95],alloy,[-.048,0,0]);
    box(x,.132,93,2.36,.058,1.1,steel);
    box(x,.174,93,1.71,.03,.96,alloy);
    box(x,.239,94.36,2.47,.23,1.42,steel);
    for(const k of [-1,1]){
      box(x+1.18*k,.175,92.78,.082,.033,1.48,gold);
      box(x+1.24*k,.47,94.28,.099,.7,1.52,gold);
    }
    box(x,.96,95.17,2.65,1.65,.29,teal);
    box(x,.95,94.994,2.05,1.18,.08,'#142c37');
    box(x+1.12,.83,93.81,.093,1.35,.093,steel);
    box(x+1.12,1.51,93.81,.32,.49,.27,steel);
  }
  box(0,1.98,95,30,.29,1.16,steel);
  box(0,1.92,94.4,30,.1,.06,gold);
  box(0,.71,95.55,30,1.08,.58,alloy);
  for(const [x,,color] of zones){
    box(x,.138,97.19,10.42,.031,.13,color);
    box(x,.138,98.96,10.42,.031,.09,color);
    box(x,3.33,105.51,10.98,6.43,.32,steel);
    for(let j=-4;j<=4;j++)box(x+j*1.14,3.04,105.29,1.06,5.79,.14,alloy);
    box(x,6.43,105.2,10.95,.22,.6,color);
    for(const k of [-1,1])box(x+k*5.24,3.39,105.02,.29,6.57,.53,steel);
  }
  for(let j=-2;j<=2;j++){
    box(j*11,.55,100.89,.18,.86,8.64,alloy);
    box(j*11,1,100.89,.22,.06,8.65,steel);
  }
}

function equipment(p:Pieces){
  const {box,pipe}=kit(p);
  // Odour extraction, sealed receiving pit and control booth.
  box(16.5,1.81,102,8.8,3.36,4.46,teal);
  box(14.6,1.53,99.73,4.45,2.84,.2,steel);
  for(let i=0;i<11;i++)box(14.6,.42+i*.228,99.59,4.12,.182,.12,alloy);
  box(18.88,2.1,99.66,3.24,1.53,.31,steel);
  for(let i=0;i<3;i++)box(17.86+i*1.02,2.12,99.48,.94,1.29,.05,'#8fd4ea');
  box(16.5,3.65,101.47,9.36,.38,5.59,steel);
  box(16.5,3.62,98.65,9.37,.14,.1,gold);
  for(const x of [13.8,16.5,19.2]){
    pipe(x,4.02,102,1.56,.36,alloy);
    pipe(x,4.23,102,1.23,.09,steel);
  }
  pipe(16.45,2.25,95.24,.6,3.16,alloy,'x');
  pipe(16.5,2.25,96.98,.61,3.88,alloy,'z');
  pipe(16.5,2.95,98.76,.63,1.68,alloy);
  pipe(0,2.25,95.2,.52,30,alloy,'x');
  for(let i=-5;i<=5;i++)pipe(i*2.9,2.25,95.2,.56,.11,teal,'x');

  // Sorting line, driven rollers, magnetic separator and segregated bunkers.
  box(5.5,1.01,100.08,9.7,.47,1.28,steel);
  for(let i=0;i<26;i++)pipe(1+i*.36,1.26,100.08,.32,1.09,alloy,'z');
  for(const x of [1,3.7,6.8,10]){
    box(x,.56,100,.22,.91,1.15,steel);
    box(x,.26,100,.44,.26,1.25,gold);
  }
  for(const x of [6.6,9.25])box(x,2,100.65,.16,3.81,.22,steel);
  box(7.92,3.65,100.15,3.03,.24,1.55,gold);
  pipe(7.94,3.07,100.1,.42,1.1,steel);
  pipe(7.94,2.62,100.1,1.42,.38,'#e24c36');
  for(const [x,c] of [[8.8,'#13846b'],[5.5,'#1a63a5'],[2.18,'#b43d31']] as const){
    box(x,1.49,103.32,3.07,2.69,2.91,c);
    box(x,2.88,103.32,3.14,.18,2.99,steel);
    for(let i=-3;i<=3;i++)box(x+i*.39,1.56,101.83,.074,2.37,.082,alloy);
  }
  // Furnace, steam drum, turbine, transformer and covered compost bunker.
  box(-2.48,2.02,102,3.44,3.8,4.46,'#923e27');
  box(-2.48,1.65,99.71,2.69,2.19,.26,steel);
  for(let i=0;i<5;i++)p.add('light',[-2.48,.96+i*.34,99.53],[2.43,.27,.12],i%2?'#ffbd3d':'#ff611c');
  pipe(-2.48,4.14,102,1.35,3.32,alloy,'x');
  pipe(-4.79,4.13,102,.37,1.88,gold,'x');
  pipe(-5.59,2.91,102,.4,2.66,gold);
  pipe(-5.59,1.51,101.41,2.09,3.41,teal,'z');
  for(let i=0;i<5;i++)pipe(-5.59,1.51,99.67+i*.56,2.14,.12,alloy,'z');
  pipe(-5.59,1.51,99.55,.89,.27,steel,'z');
  box(-5.59,.37,101,2.58,.43,3.81,steel);
  box(-8.96,1.05,100.31,2.58,1.85,1.34,steel);
  for(let i=0;i<8;i++)box(-10+i*.3,1,99.58,.1,1.55,.19,alloy);
  for(const x of [-9.76,-8.96,-8.16]){
    pipe(x,2.35,100.32,.13,1.21,gold);
    for(let i=0;i<4;i++)pipe(x,2.03+i*.19,100.32,.38,.12,pale);
  }
  box(-8.96,2.97,100.32,1.84,.08,.09,gold);
  box(-8.84,1.04,103.4,3.13,1.83,2.84,'#457452');
  for(const x of [-10.26,-7.42])box(x,2.08,102.1,.15,4,.15,steel);
  box(-8.84,4.1,103.35,3.38,.21,3.45,teal);

}
function utilities(p:Pieces){
  const {pipe}=kit(p);
  // Scrubber, flue and lidded settling tanks on the rear apron.
  pipe(-8.05,4.42,103.68,.56,11.65,alloy,'x');
  for(const x of [-13.55,-16.45]){
    pipe(x,2.37,102.29,2.47,4.45,'#4b8eaa');
    for(const y of [.44,1.54,3.52,4.5])pipe(x,y,102.29,2.57,.16,pale);
    pipe(x,4.68,102.29,.47,.67,steel);
    pipe(x,4.73,103.06,.42,1.72,alloy,'z');
  }
  pipe(-16.7,4.48,103.69,.54,6.29,alloy,'x');
  pipe(-20.73,4.48,103.69,.53,2.1,alloy,'x');
  pipe(-21.6,4.48,105.62,.53,4.18,alloy,'z');
  pipe(-21.6,6.01,107.72,1.42,11.74,alloy);
  for(const y of [1,4,7,9.6,10.48,11.36])pipe(-21.6,y,107.72,1.53,.41,'#d45134');
  pipe(-21.6,11.94,107.72,1.59,.24,steel);
  for(const x of [-18.62,-13.96]){
    pipe(x,1.08,107.83,3.84,1.91,teal);
    pipe(x,2.06,107.83,3.93,.15,alloy);
    pipe(x,2.16,107.83,3.46,.08,'#6ac8cd');
    pipe(x,2.27,107.83,.24,3.57,pale,'x');
    pipe(x,.68,105.19,.38,3.78,steel,'z');
  }
}
function consoles(p:Pieces){
  const {box}=kit(p);
  for(const x of [19,14,9.4,1.6,-2.2,-8.9,-13.2,-19.6]){
    box(x,.69,99.15,1,.99,.45,steel);
    box(x,1.31,99.15,1.14,.62,.21,pale);
    box(x,1.31,99.02,.97,.47,.04,'#1a6275');
    p.add('light',[x+.33,1.31,98.99],[.11,.11,.04],'#91ffd0');
  }
}

function enclosure(p:Pieces){
  const {box,pipe}=kit(p);
  // Separate mechanical roof and service gallery from the solar array.
  for(const x of [-17,-6]){
    box(x,7.08,101.69,6.18,.91,3.38,alloy);
    for(const dx of [-1.55,1.55]){
      pipe(x+dx,7.62,101.69,2.38,.16,steel);
      pipe(x+dx,7.73,101.69,.52,.14,pale);
      for(let i=0;i<4;i++)p.add('box',[x+dx,7.71,101.69],[2.26,.04,.08],pale,[0,i*Math.PI/4,0]);
    }
    pipe(x,7.1,104.18,.62,2.48,teal,'z');
  }
  for(const z of [96.51,105.38]){
    for(let x=-21;x<=21;x+=2)box(x,7.12,z,.064,.98,.064,steel);
    box(0,7.61,z,42.18,.088,.077,gold);
  }
  box(0,7.63,96.31,17.2,1.81,.21,steel);
  for(const [x,,tone] of zones){
    box(x,3.2,96.65,10.96,6.2,.31,pale);
    box(x,3.25,96.44,10.84,1.56,.16,steel);
    for(let j=-4;j<=4;j++)box(x+j*1.16,3.28,96.33,1.03,1.27,.09,'#689bad');
    box(x,1.29,96.41,4.83,2.33,.18,tone);
    for(let j=0;j<6;j++)box(x,.32+j*.36,96.29,4.34,.31,.12,alloy);
    box(x,6.48,101,10.95,.34,10.14,pale);
    box(x,6.45,95.85,10.98,.36,.22,tone);
    if(x>0)for(let j=-3;j<=3;j++)box(x+j*1.36,6.69,101.32,1.26,.13,6.77,'#375b77');
    for(const k of [-1,1])box(x+k*5.36,3.31,96.26,.24,6.45,.35,steel);
  }
  for(const k of [-1,1])box(22*k,3.3,100.98,.21,6.32,8.73,alloy);
}

function Sign({text,x,y,z,width,color='#274a62'}:{text:string;x:number;y:number;z:number;width:number;color?:string}){
  const height=width>5?1.46:.76;
  const image=useMemo(()=>{
    const cv=document.createElement('canvas');
    cv.width=width>5?1024:384;cv.height=144;
    const ctx=cv.getContext('2d')!;
    ctx.fillStyle='#102739';ctx.fillRect(0,0,cv.width,cv.height);
    ctx.fillStyle=color;ctx.fillRect(0,119,cv.width,25);
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='700 66px Arial';ctx.fillText(text,cv.width/2,65,cv.width-43);
    return cv;
  },[text,color,width]);
  return <mesh name={text} position={[x,y,z]} rotation={[0,Math.PI,0]}>
    <planeGeometry args={[width,height]}/>
    <meshBasicMaterial toneMapped={false}><canvasTexture attach="map" image={image} anisotropy={4}/></meshBasicMaterial>
  </mesh>;
}

function Process({world,cut}:{world:Journey;cut:boolean}){
  const group=useRef<Group>(null),moving=useRef<InstancedMesh>(null),steam=useRef<InstancedMesh>(null);
  const [part,tint,center]=useMemo(()=>[new Object3D(),new Color(),new Vector3(0,2,plant.z)] as const,[]);
  useFrame(({camera})=>{
    const batch=moving.current,mist=steam.current;
    if(!group.current||!batch||!mist)return;
    group.current.visible=cut||camera.position.distanceToSquared(center)<105*105;
    if(!group.current.visible)return;
    const {seconds:t,bins}=world.city;
    let count=0;
    function add(x:number,y:number,z:number,w:number,h:number,d:number,color:string){
      part.position.set(x,y,z);part.scale.set(w,h,d);part.updateMatrix();
      batch!.setMatrixAt(count,part.matrix);batch!.setColorAt(count++,tint.set(color));
    }
    for(const bin of bins){
      const open=bin.load==='DUMPING'?Math.min(1,bin.tip*7,(1-bin.tip)*7):0;
      add(bin.bay+1.12,1.52,93.66,.21,.32,.06,open?'#ff8532':bin.load==='FULL'?'#ffdd50':'#45ff99');
      add(bin.bay,1.55-.55*(1-open),94.92,1.91,.1+1.05*(1-open),.1,alloy);
    }
    for(let i=0;i<8;i++){
      const x=10-((i*1.12+t*1.24)%8.96);
      const raised=i%3===0?Math.max(0,1-Math.abs(x-7.94))*.69:0;
      add(x,1.65+raised,100,.59,.46,.6,['#b6d0d7','#d09550','#057d6b'][i%3]);
    }
    batch.count=count;batch.instanceMatrix.needsUpdate=true;
    if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
    for(let i=0;i<6;i++){
      const k=(t*.29+i/6)%1;
      part.position.set(-21.6-2.9*k*k,12.08+k*5.9,107.72+.33*Math.sin(t*1.34+i));
      part.scale.setScalar((1-k*k)*(.55+k*2.5));part.updateMatrix();
      mist.setMatrixAt(i,part.matrix);
    }
    mist.instanceMatrix.needsUpdate=true;
  });
  return <group name="plant/process" ref={group}>
    <SetPieces name="plant/consoles" build={consoles}/>
    <SetPieces name="plant/equipment" build={equipment}/>
    <instancedMesh name="plant/line" ref={moving} args={[undefined,undefined,2*sanitationWorkers+8]} frustumCulled={false}>
      <boxGeometry/><meshBasicMaterial toneMapped={false}/>
    </instancedMesh>
    <instancedMesh name="plant/vapour" ref={steam} args={[undefined,undefined,6]} frustumCulled={false}>
      <icosahedronGeometry args={[.5,1]}/><meshBasicMaterial color="white" transparent opacity={.19} depthWrite={false}/>
    </instancedMesh>
  </group>;
}

export function RecoveryPlant({world,cut}:{world:Journey;cut:boolean}){
  return <group name="recovery-plant">
    <SetPieces name="plant/reception" build={apron}/>
    <SetPieces name="plant/scrubber" build={utilities}/>
    {!cut&&<Sign text="NHÀ MÁY XỬ LÝ RÁC  ·  AURELIA" x={0} y={7.64} z={96.17} width={16.81} color={teal}/>}
    {!cut&&<SetPieces name="plant/shell" build={enclosure}/>}
    {zones.map(([x,text,color])=><Sign key={x} {...{text,x,color}} y={5.48} z={cut?104.72:96.16} width={10.37}/>)}
    {cut&&<>
      <Sign text="NHỰA / KIM LOẠI" x={8.8} y={3.97} z={104.7} width={3.01} color="#149b70"/>
      <Sign text="CỒNG KỀNH" x={5.5} y={3.97} z={104.7} width={3.01} color="#2566ad"/>
      <Sign text="CÁCH LY NGUY HẠI" x={2.18} y={3.97} z={104.7} width={3.01} color="#d04334"/>
      <Sign text="Ủ COMPOST" x={-8.84} y={3.56} z={101.57} width={3.2} color="#40894d"/>
    </>}
    <Process world={world} cut={cut}/>
  </group>;
}
