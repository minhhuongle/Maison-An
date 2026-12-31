import {Drawing,monitor,type Profile} from './draw';

const white='#eff8f6',teal='#0D9488',red='#DC2626',blue='#2563EB',steel='#638388';
export const clinic={
 facadeStyle:'ribbon-louvres',roofProfile:'recessed-HVAC',floorPalette:[white,teal,red,blue],
 columnGrid:[-8.8,-3,3,8.8],circulationType:'medical-lift',lightingMood:'daylight-scrub',
 floors:['Cấp cứu & Phân loại','Chẩn đoán & Nội trú','Phẫu thuật & ICU']
} satisfies Profile;

// Shared local bed origins. Mattress top = 0.80 + 0.22 / 2.
export const mattressTop=.91;
export const careBeds=[
 [-5.54,.1,-1.31],[-6.52,4.32,-2.1],[-3.21,4.32,-2.1],
 [-5.58,8.5,-1.12],[4.48,8.5,-.66]
] as const;
export function hospital(detail:boolean){
 const p=new Drawing(clinic,4,9),{box,round,light,glass}=p;
 const H=4.2;
 function cross(x:number,y:number,z:number,s:number){
  light(x,y,z,.32*s,s,.09,red);light(x,y,z+.01,s,.32*s,.09,red);
 }
 function bed(x:number,y:number,z:number,icu=false){
  box(x,y+.47,z,1.56,.51,2.57,steel);
  box(x,y+.8,z,1.79,.22,2.75,white);
  box(x,y+1,z-.94,1.23,.21,.62,'#ffffff');
  box(x,y+.97,z+.42,1.81,.2,1.56,icu?teal:'#85cbde');
  for(const k of [-1,1]){
   box(x+k*.9,y+1,z,.08,.35,2.31,white);
   round(x+k*.61,y+.23,z+.94,.26,.14,.26,steel,Math.PI/2);
  }
  box(x+.94,y+1.22,z-.97,.1,2.4,.1,steel);
  monitor(p,x+.94,y+2.32,z-.97,1.08,'#163547');
  for(let i=0;i<6;i++)light(x+.6+i*.14,y+2.32,z-.887,.17,.04,.02,'#72ffc0',i===2?1:i===3?-1:0);
 }
 box(0,.02,0,19,.18,12,white);
 for(let i=0;i<3;i++){
  const y=i*H;
  p.slab(y,18.5,11.4,white,i?[5.89,8.54,-4.8,-1.4]:undefined);
  box(0,y+2,-5.54,18,4.2,.24,white);
  box(0,y+1.19,-5.36,17.9,.75,.14,teal);
  for(const x of clinic.columnGrid)box(x,y+2,-4.95,.28,H,.49,steel);
  for(const k of [-1,1]){
   box(8.85*k,y+2,0,.23,H,11,'#b6dddb');
   box(k*5.33,y+2,5.36,7,3.8,.16,teal);
   glass(k*5.33,y+2.3,5.51,6.64,2.43,.08,'#80cced');
   for(let j=0;j<4;j++)box(k*5.33,y+1.68+.6*j,5.78,7.12,.086,.65,white);
  }
  box(0,y+.13,3.76,18.02,.22,.31,teal);
  light(0,y+3.92,2.94,16,.06,.15,'#ddffff');
  // Stretchers can enter the lift from the unobstructed central gallery.
  box(7.21,y+2.1,-3.15,2.87,4.14,3.65,teal);
  for(const k of [-1,1])box(7.21+k*.55,y+1.58,-1.27,1.065,3,.1,'#c7d5dc');
  light(7.21,y+3.49,-1.24,.81,.26,.1,blue);
  light(8.5,y+1.49,-1.22,.13,.37,.1,'#ffffff');
  if(i)glass(0,y+.68,3.29,17.2,1.05,.06,'#b7eded');
  if(!detail)continue;
  for(const x of [-7,-3.46,0,3.5,7])light(x,y+3.95,-2,2.66,.05,1,'#ffffff');
 }
 // Flat parapet, recessed chiller fans and a cross illuminated on both faces.
 box(0,12.62,0,18.87,.32,11.74,white);
 for(const k of [-1,1]){
  box(k*9.22,13.11,0,.23,1.04,11.66,teal);
  box(0,13.11,k*5.68,18.52,1.04,.25,teal);
  box(k*5.23,13,-1,4,.79,3.2,steel);
  for(const dx of [-.91,.91]){
   round(k*5.23+dx,13.42,-1,1.59,.12,1.59,white);
   round(k*5.23+dx,13.51,-1,1.28,.12,1.28,'#506971');
   for(let j=-2;j<=2;j++)box(k*5.23+dx+j*.22,13.61,-1,.07,.06,1.07,steel);
  }
 }
 box(0,14.18,.2,3.7,2.95,1.4,white);cross(0,14.56,.96,1.72);
 box(0,8.18,5.45,3.68,8.1,.3,white);cross(0,9.89,5.68,2.26);
 // Separate ambulance lane and suspended barrel vault at the front.
 for(let j=0;j<=16;j++){
  const a=(j/16-.5)*Math.PI;
  box(-4.48+2.71*Math.sin(a),3.15+1.34*Math.cos(a),6.52,.57,.13,4.62,white,-a);
  box(-4.48+2.71*Math.sin(a),3.15+1.34*Math.cos(a),8.85,.57,.17,.21,red,-a);
 }
 for(const x of [-7.12,-1.81])round(x,1.54,8.52,.17,3.1,.17,steel);
 if(!detail)return p;
 // Emergency bays, curtain tracks, reception and sample analysis.
 careBeds.forEach(([x,y,z],i)=>bed(x,y,z,i>=3));
 for(const x of [-7.3,-3.31]){
  box(x,3.8,-2,.12,.12,5,steel);
  for(let j=0;j<9;j++)box(x+(j%2)*.08,2,-3.85+j*.32,.11,3.19,.36,j%2?'#a1d6d3':'#c5f5ef');
 }
 cross(0,2.5,-5.1,1.82);
 box(3.85,.7,-3.2,3.7,1.19,1.14,teal);
 for(let j=0;j<7;j++)round(2.42+j*.34,1.63,-3.14,.2,.64,.2,j%2?blue:white);
 for(const x of [-4.25,4.25]){
  box(x,.65,2.95,3.24,1,.9,teal);
  box(x,1.21,2.95,3.33,.12,1.05,white);monitor(p,x+.84,1.63,2.92);
  cross(x,.7,3.43,.67);
 }
 // Ward with nurses' island, ultrasound cart and scanner bore.

 box(.24,H+.7,1,3.77,1.19,1.46,teal);monitor(p,.82,H+1.85,.9);
 round(3.67,H+1.83,-2.48,3.17,1.36,3.17,white,Math.PI/2);
 round(3.67,H+1.83,-1.77,2.41,.11,2.41,blue,Math.PI/2);
 round(3.67,H+1.83,-1.7,1.95,.12,1.95,'#213846',Math.PI/2);
 box(3.67,H+1.21,.02,1.14,.24,3.38,white);
 box(-1.48,H+.74,-1.39,.74,1.2,.69,steel);monitor(p,-1.48,H+1.79,-1.38);
 // Sterile airlock, surgical lights, operating table and recovery.
 const y=2*H;
 for(const k of [-1,1]){
  for(const dx of [0,.25])glass(k*(2.72+dx),y+2,-1.73,.075,3.83,7,'#73d3dd');
  box(k*2.71,y+2,1.77,.11,4,.11,teal);
  round(k*.87,y+3.47,-.18,.13,1,.13,steel);
  round(k*.87,y+2.97,-.18,1.36,.25,1.36,blue);
  light(k*.87,y+2.82,-.18,1.01,.06,.92,'#ffffe8');
 }

 round(0,y+.7,-.11,.81,1.27,.81,steel);box(0,y+1.39,-.11,1.54,.28,3.52,teal);
 monitor(p,-1.89,y+1.99,-1.33,1.3);
 return p;
}
