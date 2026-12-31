import {Drawing,chair,monitor,type Profile} from './draw';
const porcelain='#fff6e4',wood='#b67d49',orange='#F97316',green='#16A34A',iron='#41505a';
export const retail={
 facadeStyle:'glazed-span',roofProfile:'sawtooth-truss',floorPalette:[porcelain,wood,orange,green],
 columnGrid:[-8.8,-1.6,8.8],circulationType:'switchback-escalators',lightingMood:'warm-display',
 floors:['Tươi sống & Thu ngân','Gia dụng, Thời trang & Điện máy','Food Court & Kho vận']
} satisfies Profile;

export function market(detail:boolean){
 const p=new Drawing(retail,3.84,7),{box,light,glass,round}=p;
 const H=4.38;
 box(0,.035,7.31,7,.14,3.04,wood);
 for(let i=0;i<3;i++){
  const y=i*H;
  p.slab(y,18.7,11.42,porcelain,i?[1,7.54,-.24,1.59]:undefined);
  box(0,y+2.15,-5.52,18,4.35,.24,wood);
  for(const x of retail.columnGrid){
   box(x,y+2.14,-5,.24,H,.36,iron);
   if(i||x!==-1.6)box(x,y+2.14,5.42,.24,H,.36,iron);
  }
  for(const k of [-1,1]){
   glass(k*8.9,y+2.19,0,.16,H,10.94,'#95defd');
   glass(k*5.23,y+2.19,5.43,7.01,4.22,.1,'#9cdaeb');
   for(let j=0;j<4;j++)box(k*(2+j*1.89),y+2.1,5.53,.12,H,.14,iron);
  }
  box(0,y-.03,3.63,18.55,.25,.29,wood);
  light(0,y+.13,3.64,18.55,.06,.17,i===0?green:orange);
  for(let j=0;j<12;j++)box(-8.23+j*1.48,y+2.14,-5.28,.23,H,.19,'#dea970');
  box(0,y+H-.22,5.61,18.92,.36,.38,wood);
  light(0,y+H-.24,2.91,17.2,.1,.23,'#ffe9ad');
 }
 // Cantilevered steel lattice. Four roof bays retain their sawtooth silhouette.
 for(let i=0;i<4;i++){
  const x=-7.2+i*4.8;
  box(x,13.94,0,5.02,.24,13.04,porcelain,.257);
  box(x+2.27,13.89,0,.18,1.31,12.61,green);
  for(const z of [-5,3.24,6.31]){
   box(x,13.16,z,4.81,.17,.2,iron);
   for(let j=0;j<4;j++)box(x-1.82+j*1.19,13.39+j*.15,z,.1,1.48,.13,wood,j%2?.94:-.94);
  }
 }
 for(let j=0;j<15;j++)box(-8.48+j*1.21,4.2,6.01,1.18,.54,1.53,j%2?porcelain:orange);
 if(!detail)return p;
 // The escalators reverse direction at the upper landing. Both slabs have a cut-out.
 for(const i of [0,1]){
  const dir=i?-1:1;
  for(let j=0;j<22;j++){
   const x=4.27+dir*((j+.5)/22-.5)*6.54;
   box(x,H*i+.1+H*j/22,.68,.31,.28,1.61,iron);
   light(x,H*i+.242+H*j/22,1.45,.28,.034,.09,orange);
  }
  for(const z of [-.13,1.48]){
   const a=dir*Math.atan2(H,6.54);
   glass(4.27,H*(i+.5)+.54,z,7.82,.77,.08,'#93e8f2',a);
   box(4.27,H*(i+.5)+.98,z,7.91,.12,.14,green,a);
   box(4.27,H*(i+.5)-.15,z,7.91,.19,.2,wood,a);
  }
 }
 // Cold cases and stepped fresh produce. Leave the shopper path through x=0 and -2.3.
 for(const x of [-7,-4.73,2.21,4.51,6.81]){
  box(x,1.58,-4.38,2.13,2.98,1.25,iron);
  for(let j=0;j<4;j++){
   const y=.54+j*.57;
   box(x,y,-3.77,2.05,.09,.79,porcelain);
   for(let k=-2;k<=2;k++)round(x+k*.38,y+.24,-3.61,.25,.4,.24,[orange,porcelain,green,'#eeb13c'][(j+k+2)%4]);
  }
  glass(x,1.66,-3.28,2.04,2.48,.08,'#b4edf5');light(x,2.98,-3.51,2,.1,.44,'#fffdeb');
 }
 for(let i=0;i<3;i++){
  const x=-7.44+i*1.43;
  box(x,.61+i*.09,-.63,1.33,.96+i*.18,2.78,wood);
  for(let k=0;k<3;k++)for(let j=0;j<7;j++)p.ball(x-.42+.41*k,1.21+i*.18,-1.81+j*.39,.42,[orange,green,'#f2c248'][i]);
 }
 for(const x of [-4.36,4.42]){
  box(x,.62,2.92,3.71,1.05,1.01,green);box(x,1.18,2.92,3.63,.14,.98,iron);
  monitor(p,x+.62,1.57,2.84);
  for(const dx of [-.74,.74])box(x+dx,.74,3.48,.12,1.27,.18,orange);
 }
 for(const x of [-1.54,1.54])box(x,.73,3.1,.21,1.29,.42,iron);
 for(const x of [-7.67,-6.64]){
  glass(x,.78,2.84,.83,.65,1.17,'#5d8597');
  for(const k of [-1,1]){
   round(x+.26*k,.27,3.2,.27,.15,.27,iron,Math.PI/2);
   box(x,.5,2.84+.55*k,.91,.09,.12,iron);
  }
  box(x,1.21,3.46,.91,.13,.13,orange);
 }
 // T2 fitting booth, garments, homeware shelves and display wall.
 for(const x of [-7.88,-6.39]){
  box(x,H+1.58,-2,1.46,3,2.76,wood);
  for(let j=0;j<6;j++)box(x-.58+j*.23,H+1.48,-.57,.2,2.6,.19,j%2?orange:'#efab7e');
 }
 box(-3.71,H+2.72,.76,4.2,.08,.12,iron);
 for(const k of [-1,1])box(-3.71+2*k,H+1.38,.76,.09,2.73,.12,iron);
 for(let j=0;j<5;j++){
  const x=-5.19+j*.75,c=[green,orange,porcelain,'#58889f',orange][j];
  box(x,H+1.83,.76,.5,1.14,.42,c);box(x,H+2.19,.76,.71,.31,.45,c);
  round(x,H+2.53,.76,.055,.4,.05,iron);
 }
 for(const x of [1.61,4.29,6.97])monitor(p,x,H+2.43,-4.81,2.52,'#6ec8ce');
 for(const y of [.47,1.56]){
  box(-2,H+y,-3.6,6.5,.14,1.27,wood);
  for(let j=0;j<6;j++)round(-4.5+j,H+y+.42,-3.64,.71,.75,.71,j%2?porcelain:green);
 }
 // Food court and distribution racks.
 for(const x of [-6.9,-3.73,-.56]){
  round(x,2*H+1.04,1.05,1.96,.15,1.96,wood);
  round(x,2*H+.56,1.05,.19,.94,.19,iron);
  for(const k of [-1,1])chair(p,x+k*1.03,2*H+.12,1.42,k===1?green:orange);
  round(x,2*H+1.35,1,.24,.46,.24,porcelain);
 }
 box(-4,2*H+.71,-3.51,8,1.26,1.46,orange);
 for(let j=0;j<4;j++)round(-6+j*1.01,2*H+1.91,-3.47,.65,1.11,.65,porcelain);
 for(const y of [.23,1.53,2.83]){
  box(4.61,2*H+y,-3.31,7.4,.1,2.26,iron);
  for(let j=0;j<5;j++)box(1.76+j*1.45,2*H+y+.54,-3.47,1.37,.98,1.66,'#ce9f68');
 }
 return p;
}
