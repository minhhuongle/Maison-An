import {useMemo} from 'react';
import {level,type Floor} from './building';
import {Landmark} from './landmarks/Landmark';
import {skySpa} from './landmarks/skySpa';
import {publicBaths,ensuite} from './wetPlan';
import {paRooms,spineZ} from './pa01';
import {SetPieces,type Pieces} from './SetPieces';
import {Label} from './BuildingInterior';

const stone='#f6eee2',brass='#c39b53',tile='#97b8b6',porcelain='#fffefe',teal='#20464c',oak='#805236';
function fit(p:Pieces,floor:Floor,winter:boolean,cut:boolean){
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c=stone)=>p.add('box',[x,y,z],[w,h,d],c);
 const drum=(x:number,y:number,z:number,w:number,h:number,c=brass)=>p.add('drum',[x,y,z],[w,h,w],c);
 function wc(x:number,z:number,s:number){
  box(x,.52,z+s*.21,.43,.86,.18,porcelain);
  drum(x,.24,z,.42,.43,porcelain);drum(x,.46,z,.5,.08,porcelain);drum(x,.507,z,.33,.023,tile);
  box(x,.96,z+s*.21,.16,.06,.05,brass);
 }
 function sink(x:number,z:number,s:number){
  box(x,.43,z,.74,.8,.49,oak);box(x,.86,z,.79,.09,.53,porcelain);drum(x,.94,z,.43,.11,porcelain);
  drum(x,1.04,z+s*.18,.044,.33);box(x,1.19,z+s*.11,.04,.04,.17,brass);
  box(x,1.65,z+s*.25,.69,.89,.05,brass);box(x,1.65,z+s*.21,.63,.83,.05,tile);
  for(const k of [-1,1])p.add('light',[x+k*.29,1.65,z+s*.17],[.025,.77,.03],'#fff3c6');
 }
 function towels(x:number,z:number){
  for(let i=0;i<3;i++)box(x,1.16+i*.1,z,.48,.09,.28,i===1?'#ebd9bb':porcelain);
  box(x,1.09,z,.58,.056,.34,brass);
 }
 function spray(x:number,z:number){
  drum(x,1.34,z,.042,1.85);box(x,2.22,z,.52,.044,.04,brass);drum(x+.22,2.16,z,.28,.094);
 }
 function plant(x:number,z:number){
  drum(x,.31,z,.49,.58,oak);drum(x,.61,z,.52,.06);
  for(let i=-1;i<=1;i++)p.add('ball',[x+i*.16,1.03-Math.abs(i)*.14,z],[.25,.88,.32],i?'#508359':'#326551',[0,0,-i*.42]);
 }
 for(const a of publicBaths.filter(r=>r.floor===floor)){
  const {x,z,w,d,s}=a;
  box(x,.05,z+s*d/2,w,.072,d,tile);box(x,1.18,z+s*d,w,2.36,.1);
  for(const k of [-1,1]){
   box(x+k*w/2,1.18,z+s*d/2,.085,2.36,d);
   box(x+k*(w+1.45)/4,1.05,z,(w-1.45)/2,2.1,.09);
   box(x+k*.73,1.13,z,.08,2.26,.12,brass);
   const stall=x+k*w/4;
   wc(stall,z+s*(d-.54),s);
   box(stall+k*.48,1.01,z+s*1.79,.055,1.87,.88,teal);
   box(stall+k*.44,1.08,z+s*1.4,.065,.08,.068,brass);
   sink(x-w/2+.52,z+s*(.45+(k+1)*.42),-s);
  }
  box(x,1.05,z+s*(d+1.8)/2,.082,2.1,d-1.78);
  box(x+w/2-.32,1.16,z+s*.23,.39,.52,.25,porcelain);
  box(x+w/2-.32,1.09,z+s*.37,.29,.094,.045,teal);
  box(x,2.33,z,2.64,.41,.13,teal);
  if(floor===8||floor===5){
   for(let j=0;j<3;j++){
    box(x+w/2-.22,1,z+s*(.56+j*.39),.41,1.93,.35,oak);
    box(x+w/2-.44,1,z+s*(.56+j*.39),.065,.16,.056,brass);
   }
  }
 }
 for(const r of paRooms.filter(r=>r.floor===floor)){
  const [x,z,w,d]=ensuite(r),s=r.side;
  box(x,.052,z,w,.07,d,tile);
  for(const k of [-1,1])box(x,.84,z+k*d/2,w,1.66,.056,stone);
  box(x+.9,.93,z+s*.76,.05,1.86,1.37,'#c4dddc');
  box(x+.9,1.06,z+s*.13,.074,.41,.046,brass);
  box(x+.9,1.91,z,.05,.055,d,brass);
  wc(x-.48,z-s*.04,-s);sink(x-.38,z-s*1.12,-s);
  box(x,.137,z+s*.92,1.62,.16,.91,porcelain);
  spray(x-.41,z+s*1.24);towels(x+.48,z-s*1.24);
  box(r.x,2.12,r.door[1]+s*(r.rect[3]-.18),r.width-.34,.095,.17,brass);
  for(const k of [-1,1])for(let j=0;j<4;j++)drum(r.x+k*(r.width/2-.16-j*.094),1.11,r.door[1]+s*(r.rect[3]-.21),.128,2.11,j%2?'#e0c496':stone);
 }
 if(floor===5){
  // Glazed stair headhouse, roof terrace and pool rinsing stations.
  if(!cut)box(9,3.02,-16.96,7.98,.135,5.55,teal);
  for(let j=0;j<6;j++)box(5.28+j*1.1,1.5,-19.46,.079,3,.08,brass);
  for(let i=0;i<3;i++){
   const x=-11.1+i*1.78;
   box(x,.11,-18.95,1.7,.18,1.68,stone);spray(x-.22,-19.57);box(x-.85,.95,-18.95,.07,1.9,1.67,tile);
  }
  for(let i=0;i<8;i++){
   const x=-11.9+i*2.12;
   box(x,.29,-22.7,2,.57,1.75,teal);plant(x,-22.7);
   p.ball(x,1.23,-22.7,1.46,winter?'#f6fbff':'#498564');
  }
  for(const x of [-12.39,12.43]){
   plant(x,5.09);if(winter)p.ball(x,1.47,5.09,.29,porcelain);
  }
  if(winter&&!cut)box(9,3.13,-16.96,8,.09,5.6,porcelain);
  return;
 }
 // Planted lightwell outside the rear suites. Keep the staff landing clear.
 if(paRooms.some(r=>r.floor===floor)){
  box(-4.09,.05,-22.12,17.54,.08,4.05,oak);
  for(let i=0;i<6;i++){
   const x=-11.32+i*2.88;
   box(x,.31,-22.5,2.72,.52,1.58,stone);
   box(x,.59,-22.5,2.59,.065,1.46,teal);
   for(const k of [-1,1]){
    drum(x+k*.76,1.05,-22.55,.13,1.31,oak);
    p.add('ball',[x+k*.76,1.65,-22.55],[1.3,1.56,1.29],k===1?'#527e58':'#397060');
   }
   for(const k of [-1,0,1])p.ball(x+k*.47,.76,-21.94,.36,k?'#dfbea7':'#d39472');
   p.add('light',[x,.34,-21.69],[2.44,.04,.03],'#fff2bc');
  }
 }
 const h=level(floor).height,z=spineZ(floor);
 // Fixtures stay on the room side of the wall line, clear of door swings and lift call stations.
 for(let j=0;j<11;j++){
  const x=-11.75+j*2.35;
  drum(x,h-.26,z,.25,.066);p.add('light',[x,h-.31,z],[.17,.02,.17],'#ffe5ae');
  if(j%4===1){
   drum(x,h-.54,z,.045,.63);
   for(let k=0;k<9;k++){
    const a=k*Math.PI*2/9,u=x+.37*Math.cos(a),v=z+.37*Math.sin(a);
    drum(u,h-.86,v,.048,.35);p.ball(u,h-1.07,v,.135,'#ffeab9',true);
   }
  }
 }
 for(const k of [-1,1]){
  const x=k*12.94;
  for(let j=0;j<3;j++){
   const v=-5+j*4;
   box(x,1.86,v,.093,1.66,2.15,brass);box(x-k*.08,1.86,v,.06,1.49,1.97,j%2?teal:tile);
   for(const side of [-1,1]){
    box(x-k*.12,1.73,v+side*1.34,.13,.63,.07,brass);
    p.ball(x-k*.18,2.04,v+side*1.34,.19,'#fff0c0',true);
   }
  }
  for(let j=0;j<3;j++)box(x-k*.046*j,h-.27-.068*j,-2,.16,.068,15,j===1?brass:stone);
  plant(k*12.38,5.06);
 }
 if(floor===8){plant(3.43,-6.84);plant(8.46,-6.84);}
}
export function Amenities({floor,winter,cut,spaCut=false}:{spaCut?:boolean;floor:Floor;winter:boolean;cut:boolean}){
 const build=useMemo(()=>(p:Pieces)=>fit(p,floor,winter,cut),[floor,winter,cut]);
 return <><SetPieces name={'amenities-'+floor} build={build}/>
 {publicBaths.filter(a=>a.floor===floor).map(a=><Label key={a.name} text={'WC · '+a.name+([5,8].includes(floor)?' / Locker':' / Restroom')} at={[a.x,2.33,a.z-a.s*.081]} rotation={[0,a.s===1?Math.PI:0,0]} width={2.47} height={.31}/>)}
 {floor===8&&[3.11,7.81,12.63].map(x=><mesh key={x} position={[x,1.62,-2.86]}>
  <boxGeometry args={[.067,2.93,8.82]}/><meshStandardMaterial color="#96d3d8" transparent opacity={.28} depthWrite={false}/>
 </mesh>)}
 {floor===5&&<>
 <group position={[-4,0,-15]}>
  <Landmark design={skySpa} detail cut={spaCut}/>
  <Label text="AURELIA GRAND SAIGON  ·  SKY SPA" at={[-1.33,3.73,spaCut?-2.28:-1.74]} width={6.3} height={.39}/>
 </group><mesh position={[8.035,1.48,-19.39]}><boxGeometry args={[5.61,2.86,.04]}/><meshStandardMaterial color="#9bc6cd" transparent opacity={.38} depthWrite={false}/></mesh></>}
 </>;
}
