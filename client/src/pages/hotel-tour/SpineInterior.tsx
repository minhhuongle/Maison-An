import {useMemo} from 'react';
import {type Floor} from './building';
import {spineZ} from './pa01';
import {facilities} from './spine';
import {SetPieces,type Pieces} from './SetPieces';
import {Label} from './BuildingInterior';

const gold='#d6b16b',wood='#644031',stone='#fbf0da',green='#285655',metal='#50616a';
function dress(p:Pieces,floor:Floor){
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c=wood)=>p.add('box',[x,y,z],[w,h,d],c);
 const z=spineZ(floor),cx=0,w=25.6;
 box(cx,.035,z,w,.047,1.94,floor===6?'#803141':'#214651');
 for(const k of [-1,1])for(const offset of [.8,.89])box(cx,.065,z+k*offset,w,.01,.023,gold);
 for(let x=cx-w/2+.5;x<cx+w/2;x+=1.04){
  p.add('box',[x,.065,z],[.52,.011,.52],gold,[0,.785,0]);
  p.add('box',[x,.074,z],[.46,.011,.46],green,[0,.785,0]);
  p.add('star',[x,.084,z],[.31,.31,.018],gold,[-Math.PI/2,0,0]);
 }
 for(const a of facilities.filter(a=>a.floor===floor)){
  const [u,v,w,d]=a.rect,[dx,dz]=a.door;
  box(u,.01,v,w,.035,d,floor===7?'#e0d9c9':floor===8?'#c1b697':'#cfbfab');
  for(const k of [-1,1]){
   const end=u+k*w/2,start=dx+k*1.16;
   box(end,.64,v,.11,1.28,d,stone);
   box((start+end)/2,.66,dz,Math.abs(start-end),1.32,.12,stone);
   box(dx+k*1.16,1.18,dz,.12,2.36,.15,gold);
  }
  box(dx,2.35,dz,2.44,.41,.16,green);
 }
 if(floor===2||floor===3){
  for(let n=0;n<5;n++){
   box(9.75,.25+n*.42,4.54,5.2,.07,1);
   for(let j=0;j<8;j++)for(let l=0;l<3;l++)box(7.56+j*.62,.34+n*.42+l*.11,4.54,.56,.10,.87,stone);
   box(7.5,.25+n*.42,-.8,.8,.32,6,n%2?stone:green);
  }
  for(const x of [9.6,11.2]){
   box(x,.58,-2,1.18,.78,.97,green);
   for(const k of [-1,1])p.ball(x+k*.45,.17,-1.6,.29,metal);
   for(let j=0;j<4;j++)p.add('drum',[x-.41+.27*j,1.1,-2],[.26,.73,.26],stone,[Math.PI/2,0,0]);
  }
 }
 if(floor===8){
  for(let i=0;i<27;i++)box(7.875,.044,-7.25+i*.345,9.68,.023,.335,i%2?'#a17d59':'#b28e6c');
  for(const x of [3.85,4.91]){
   box(x,.2,-3.35,.9,.29,2.47,metal);box(x,.36,-3.35,.78,.06,2.37,'#222431');
   for(const k of [-1,1])box(x+k*.41,.83,-4.22,.08,1.46,.08,metal);
   box(x,1.47,-4.24,.89,.41,.13,green);box(x,1.5,-4.16,.57,.21,.02,'#84dddd');
  }
  for(const x of [3.11,7.81,12.63]){
   if(x!==12.63)box(x,1.57,-3,.042,2.42,3.73,'#a4c6cb');
   for(let i=0;i<7;i++)box(x+.045,1.56,-6.95+1.36*i,.09,3.06,.052,gold);
   for(const k of [-1,1])box(x+k*.09,3,-2.86,.055,.062,8.79,'#ffe7ac');
  }
  for(const x of [9,11.67]){
   box(x,.43,-2.85,1.15,.7,2.65,wood);box(x,.79,-2.85,1.23,.22,2.74,stone);
   box(x,.93,-2.38,1.26,.08,.78,green);box(x,.98,-3.84,.8,.2,.45,stone);
  }
  for(let i=0;i<3;i++){
   const y=.24+i*.43;
   box(4.39,y,.47,2.61,.09,.72,metal);box(9.03,y,.78,1.76,.07,.62,wood);
   for(let j=0;j<5;j++){
    const x=3.39+.49*j;
    box(x,y+.17,.47,.39,.06,.06,gold);
    for(const k of [-1,1])p.add('drum',[x+k*.145,y+.17,.47],[.24,.13,.24],metal,[0,0,Math.PI/2]);
    p.add('drum',[8.41+j*.3,y+.17,.78],[.25,.46,.25],stone,[Math.PI/2,0,0]);
   }
   for(let j=0;j<3;j++)box(9.26+j*.18,y+.165,.61,.115,.29,.115,green);
  }
 }
 if(floor===4){
  box(0,.57,.4,8,1.14,1.22,green);box(0,1.18,.4,8.33,.13,1.42,stone);
  for(let i=0;i<3;i++){
   box(0,.63+i*.65,-2,9,.087,.84,gold);
   for(let j=-11;j<=11;j++){
    const x=j*.37,y=.88+i*.65;
    p.add('drum',[x,y,-2],[.2,.42,.2],['#396758','#a65945','#c8a154'][(j+i+12)%3]);
    p.add('drum',[x,y+.27,-2],[.09,.16,.09],gold);
    p.ball(x,y-.12,-1.76,.08,'#ffe4a5',true);
   }
  }
  for(const x of [-9,-5,5,9]){
   p.add('drum',[x,.75,3.73],[1.28,.12,1.28],stone);box(x,.4,3.73,.15,.8,.15,gold);
   for(const k of [-1,1]){box(x+k,.42,3.73,.63,.73,.7,green);box(x+k,.9,3.34,.7,.7,.2,green);}
  }
  for(let j=-6;j<=6;j++)box(j*1.98,1.5,5.56,.06,3,.08,gold);
 }
}
export function SpineInterior({floor}:{floor:Floor}){
 const build=useMemo(()=>(p:Pieces)=>dress(p,floor),[floor]);
 return <><SetPieces name="spine" build={build}/>
 {facilities.filter(a=>a.floor===floor).map(a=><Label key={a.name} text={a.name.toUpperCase()} at={[a.door[0],2.35,a.door[1]+(a.rect[1]<-9?.1:-.1)]} rotation={[0,a.rect[1]<-9?0:Math.PI,0]} width={2.19} height={.29}/>)}</>;
}
