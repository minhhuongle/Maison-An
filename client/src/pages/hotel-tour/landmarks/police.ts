import {Drawing,chair,monitor,type Profile} from './draw';
const rock='#46505e',stone='#9da6ae',navy='#1E3A8A',yellow='#FACC15',night='#1c2939',paper='#e7e3d2';
export const precinct={
 facadeStyle:'fortified-portico',roofProfile:'radio-mast',floorPalette:[rock,stone,navy,yellow],
 columnGrid:[-8.62,-6.32,-2.45,2.45,6.32,8.62],circulationType:'badge-stairs',lightingMood:'night-watch',
 floors:['Tiếp dân & Tạm giữ','Điều tra, Hồ sơ & Pháp y','Chỉ huy & Giám sát']
} satisfies Profile;

export function police(detail:boolean){
 const p=new Drawing(precinct,3.85,9.8),{box,light,round,glass}=p;
 const H=4.21;
 for(let i=0;i<3;i++){
  const y=i*H;
  p.slab(y,18.97,11.84,stone,i?[-8.24,-6.14,-3.72,2.86]:undefined);
  box(0,y+2.11,-5.43,18.5,H,.41,rock);
  box(0,y+1.05,-5.18,18,1.93,.23,stone);
  for(const k of [-1,1]){
   box(k*8.89,y+2.12,0,.55,H,11.71,rock);
   box(k*5.47,y+2.11,5.43,6.97,H,.29,rock);
   box(k*5.47,y+2.41,5.59,6.59,1.53,.16,night);
   if(i)box(k*1.2,y+2.14,5.42,2.4,H,.24,navy);
  }
  for(const x of precinct.columnGrid)box(x,y+2.1,5.79,.64,H,.64,stone);
  box(0,y+.17,3.57,18.63,.38,.48,rock);
  for(const x of [-6,0,6])light(x,y+3.92,1.07,3.84,.1,.42,'#f6efcb');
  for(let j=0;j<7;j++)box(-1.03+j*.34,y+.17,3.84,.19,.34,.06,yellow,-.39);
 }
 for(const x of [-5.96,5.96])box(x,6.28,3.51,.52,12.56,.61,rock);
 box(0,12.66,0,19,.49,12,rock);box(0,13.14,0,18.69,.46,11.57,stone);
 box(0,13.71,0,8,.91,5,navy);
 for(let i=0;i<3;i++){
  box(i*2.1-2.1,13.77,2.58,.38,.48,.12,yellow,.68);
  box(i*2.1-1.8,13.77,2.58,.38,.48,.12,yellow,-.68);
 }
 for(const x of [4.79,6.31]){
  const h=x>5?3.33:4.81;
  round(x,13.4+h/2,-1,.17,h,.17,night);
  for(let j=0;j<3;j++)box(x,13.4+h-.91-j*.64,-1,1.54,.11,.16,stone);
  p.ball(x,13.4+h,-1,.29,yellow);
 }
 for(let j=0;j<4;j++)box(0,.13-j*.035,6.1+j*.45,5.72+j*.46,.19,.46,stone);
 if(!detail)return p;
 // Guard booth and interview. Keep the moving gate and the escort centreline clear.
 for(const x of [-4.01,4.11]){
  box(x,.68,2.76,2.86,1.14,1.14,navy);box(x,1.31,2.76,2.97,.14,1.29,stone);
  monitor(p,x+.57,1.87,2.84,1.11);
  glass(x,2.34,3.39,2.99,1.8,.09,'#97c7e6');
  for(const s of [-1,1])box(x+s*1.51,2.2,3.39,.11,2.17,.11,night);
 }
 for(const k of [-1,1])box(k*2.4,1.61,-3.04,.17,3,4.62,stone);
 for(let i=-8;i<=8;i++)if(Math.abs(i)>3)box(i*.29,1.55,-.81,.09,2.92,.1,night);
 box(0,3,-.81,4.86,.18,.14,night);box(0,.54,-4.65,3.72,.67,.64,rock);
 light(0,3.75,-2.73,2.1,.15,.56,'#fdf3ca');
 box(5.21,.73,-2.97,2.4,1.17,1.19,stone);
 for(const k of [-1,1])chair(p,5.21+k*1.49,.12,-2.86,navy);
 // Two opposed stairs with card readers. Side on to the section.
 for(const i of [0,1]){
  const dir=i?-1:1;
  for(let j=0;j<21;j++){
   const z=dir*(2.86-6.58*(j+.5)/21)-.43*(1-dir);
   box(-7.19,H*i+.13+H*j/21,z,1.95,.27,.33,stone);
   box(-6.26,H*i+.28+H*j/21,z,.15,.07,.28,yellow);
  }
  box(-6.17,H*(i+.5)+1.02,-.43,.11,.11,7.84,yellow,0,dir*Math.atan2(H,6.58));
  box(-6.47,H*i+.86,dir*3.17-.43*(1-dir),.36,1.41,.28,night);
  light(-6.47,H*i+1.32,dir*3.17-.43*(1-dir)+.15,.24,.28,.05,yellow);
 }
 // Incident files, briefing table and lab.
 for(let i=0;i<5;i++){
  const x=-4.67+1.97*i;
  box(x,H+1.84,-4.52,1.88,3.33,1.11,night);
  for(let j=0;j<4;j++){
   box(x,H+.63+j*.78,-3.91,1.74,.69,.14,stone);
   box(x,H+.63+j*.78,-3.82,.55,.13,.05,paper);
  }
 }
 box(-1.49,H+1.07,.68,6.12,.21,1.87,rock);
 for(const x of [-3.71,-1.51,.69]){
  box(x,H+.56,.68,.22,.96,1.36,night);
  chair(p,x,H+.12,-.68,navy);chair(p,x,H+.12,2.14,navy);
  box(x,H+1.2,.68,.61,.046,.51,paper);
 }
 glass(3.32,H+2.03,-.73,.16,3.78,7.7,'#93d6ea');
 box(6,H+.84,-1.84,4.64,1.39,1.72,stone);
 for(let i=0;i<5;i++)round(4.61+.38*i,H+1.84,-1.63,.19,.6,.19,navy);
 monitor(p,7,H+2.21,-1.91,1.56);
 // Command wall, street grids and radio desk.
 for(let j=0;j<2;j++)for(let k=0;k<5;k++){
  const x=-4.36+2.72*k,y=2*H+1.32+1.64*j;
  monitor(p,x,y,-4.76,2.48,k%2?'#224b73':navy);
  for(let l=-1;l<=1;l++)light(x+l*.52,y,-4.68,.028,1.17,.015,'#5d9fcf',.31);
  light(x,y,-4.67,1.94,.05,.018,'#8dd5e2',-.15);
  light(x+.47*Math.sin(k),y,-4.65,.15,.15,.02,yellow);
 }
 for(let i=0;i<4;i++){
  const x=-3.82+3.2*i,z=.83-Math.abs(i-1.5)*.66;
  box(x,2*H+.72,z,3,1.12,1.31,navy);
  monitor(p,x,2*H+1.86,z,1.31,'#8ab5c5');chair(p,x,2*H+.12,z+1.11,night);
  box(x+1,2*H+1.54,z,.33,.42,.26,rock);round(x+1,2*H+2.01,z,.07,.62,.07,night);
 }
 return p;
}
