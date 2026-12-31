import {departments} from './pa01';
import {SpineInterior} from './SpineInterior';
import type {Floor} from './building';
import {SetPieces,type Pieces} from './SetPieces';
import {Label} from './BuildingInterior';
const gold='#cd9848',wood='#573327',silk='#fff7ed';
function linen(p:Pieces){
 // Folded sheets along the rear wall, with clear space for both trolleys.
 p.add('box',[-10.6,1.16,-19.11],[3.16,2.32,.08],wood);
 for(let i=0;i<5;i++){
  const y=.15+i*.49;
  p.add('box',[-10.6,y,-18.85],[3.11,.06,.58],wood);
  if(i<4)for(let k=-2;k<=2;k++)for(let l=0;l<3;l++)
   p.add('box',[-10.6+k*.59,y+.093+l*.127,-18.83],[.54,.115,.49],i%2?'#d7e6e7':silk);
 }
 for(const k of [-1,1])p.add('box',[-10.6+1.55*k,1.12,-18.85],[.065,2.24,.58],gold);
 for(const k of [-1,1]){
  const x=-10.6+k*1.72;
  for(let i=0;i<5;i++){
   const y=.2+i*.43;
   p.add('box',[x,y,-16.2],[.64,.058,5],wood);
   for(let j=0;j<9;j++){
    const z=-18.34+j*.53;
    if(i===3)p.add('ball',[x,y+.22,z],[.59,.34,.5],silk);
    else if(i<4)for(let l=0;l<3;l++)p.add('box',[x,y+.1+l*.104,z],[.62,.088,.46],i===1?'#dceceb':'#fffcf2');
   }
  }
  for(const z of [-18.6,-16.2,-13.8])for(const s of [-.31,.31])p.add('box',[x+s,1.08,z],[.05,2.15,.055],gold);
  p.add('box',[-10.6+k*.68,.51,-17.65],[1.21,.75,.65],'#54817d');
  for(let i=0;i<5;i++)p.add('drum',[-10.6+k*.68+i*.21-.42,1,-17.65],[.2,.48,.2],silk,[Math.PI/2,0,0]);
  for(const s of [-.42,.42])for(const dz of [-.26,.26])
    p.ball(-10.6+k*.68+s,.16,-17.65+dz,.27,wood);
  const handle=-10.6+k*1.25;
  for(const dz of [-.27,.27])p.add('box',[handle,.93,-17.65+dz],[.05,.45,.05],gold);
  p.add('box',[handle,1.16,-17.65],[.05,.055,.61],wood);
 }
}
function chair(p:Pieces){
 p.add('box',[-4.37,.04,3.76],[11.87,.075,3.6],wood);
 for(let i=0;i<4;i++)p.add('box',[-4.4,.083+i*.004,3.8],[9.4-i*.25,.009,3.1-i*.18],i%2?'#763440':gold);
 for(let i=0;i<9;i++){
  if(i>=3&&i<=5)continue;
  const x=-9.8+i*1.29;
  p.add('box',[x,1.4,5.45],[1.26,2.76,.15],'#e1cab1');
  for(const s of [-.54,.54])p.add('box',[x+s,1.41,5.32],[.041,2.53,.046],gold);
  for(const y of [.15,2.66])p.add('box',[x,y,5.32],[1.08,.045,.047],gold);
  if(i<3||i>6){
   for(let k=0;k<4;k++){
    const y=.41+k*.49;
    p.add('box',[x,y,5.1],[1.23,.065,.42],wood);
    for(let j=0;j<8;j++)p.add('box',[x-.48+j*.138,y+.22,5.1],[.121,.35,.33],['#325557',wood,'#924140',gold][(j+k)%4]);
   }
  }
 }
 p.add('box',[-6.4,.5,3.5],[2.5,.84,.82],wood);
 for(const y of [.19,.71,.94])p.add('box',[-6.4,y,3.5],[2.55,.05,.87],gold);
 p.add('box',[-6.4,.89,4.48],[.94,1.58,.6],'#342627');
 for(const x of [-3.6,-.86]){
  p.add('box',[x,.41,3.7],[.87,.65,2.13],'#265657');
  p.add('box',[x+(x<-2?-.38:.38),.8,3.7],[.16,.65,2.15],'#194040');
 }
 p.add('drum',[-2.28,.36,3.72],[1.02,.48,1.02],gold);
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8;
  p.ball(-4.3+Math.cos(a)*.78,2.72+.15*(i%2),3.73+Math.sin(a)*.78,.17,'#ffdf8e',true);
 }
}
export function Interiors({floor}:{floor:Floor}){
 return <>{floor!==5&&<SpineInterior floor={floor}/>}<Original floor={floor}/></>;
}
function Original({floor}:{floor:Floor}){
 if(floor===1)return <><SetPieces name="linen-store" build={linen}/><Label text="KHO ĐỒ VẢI" at={[departments[0].x,1.85,departments[0].door[1]]} width={2.2} height={.42}/></>;
 if(floor===6)return <group position={[-5.8,0,-18.9]} scale={[.65,1,1]}><SetPieces name="chairman" build={chair}/><Label text="CHỦ TỊCH AURELIA" at={[-4.45,1.98,5.27]} width={2.38} height={.41}/></group>;
 return null;
}
