import {Drawing,chair,monitor} from './draw';
const cement='#E5E4D9',pine='#0F766E',line='#FBBF24',brick='#EA580C';
export function busDepot(detail:boolean){
 const p=new Drawing({
  facadeStyle:'Sawtooth coach interchange',roofProfile:'Cantilever butterfly sheds',
  floorPalette:[cement,pine,line,brick],columnGrid:[-13,-7,0,7,13],
  circulationType:'Cross-hall stairs to bays',lightingMood:'Amber wayfinding strips',
  floors:['Bến xe · Quầy vé & làn đón','Sảnh chờ · Điều độ']
 },4.2,7,true);
 const {box,glass,light}=p;
 p.slab(.01,28,10,cement);
 // Cross stair on the east leads down to the central bay and both covered walks.
 p.slab(4.35,28,10,cement,[3.3,11,-.6,2.04]);
 for(let j=0;j<19;j++){
  const x=3.53+j*.4;
  box(x,.13+(j+.5)*4.34/19,.7,.43,4.34/19,2.44,cement);
  box(x-.18,.13+(j+1)*4.34/19,.7,.06,.03,2.44,line);
  if(j%3===0)for(const z of [-.49,1.9])box(x,.67+j*4.34/19,z,.09,1.08,.09,pine);
 }
 for(const z of [-.49,1.9])box(7.13,3.32,z,8.76,.12,.1,pine,.519);
 for(const x of p.profile.columnGrid)for(const z of [-4.58,4.03]){
  if(!x)continue;
  if(z>0)for(const side of [-1,1])box(x+side*.59,3.52,z,1.65,.15,.22,pine,side*.77);
  const top=8.99+(x===-13?-2.5:x===13?2.5:3.5)*Math.tan(.135);
  box(x,(top+.13)/2,z,.42,top-.13,.46,pine);
  box(x,.49,z,.52,.95,.56,line);
 }
 for(const x of [-10.5,-3.5,3.5,10.5]){
  box(x,8.99,0,7.22,.29,11.34,cement,.135);
  box(x,8.91,4.07,7.22,.56,.2,pine,.135);
  light(x,8.55,1,5.25,.08,.27,'#fffad7',.135);
  box(x,4.28,4.03,7.02,.54,.32,pine);
  light(x,4.57,4.14,7.02,.08,.09,line);
  glass(x,6.69,4.91,6.68,3.71,.09,'#85c6c4');
 }
 for(const x of [-11.45,-7.89,-4.33]){
  box(x,2.15,-1.8,3.49,4,.34,pine);
  glass(x,2.35,-1.55,3.15,2.55,.16,'#c1e6ed');
  box(x,.7,-.51,3.46,1.18,1.77,pine);
  box(x,1.38,-.51,3.52,.19,1.99,cement);
  monitor(p,x,1.92,-.77);
  light(x,3.68,-1.51,3.38,.37,.16,x===-7.89?brick:line);
  for(let j=0;j<3;j++){
   chair(p,x-1+j,4.47,2.38,j===1?brick:pine);
   if(detail)chair(p,x-1+j,4.47,-.1,pine);
  }
 }
 box(-7.9,6.47,-4.87,11.8,4,.21,pine);
 box(9.14,6.49,-4.87,9.46,4,.19,pine);
 glass(7,6.52,-2.79,.13,3.8,4.06,'#95d6d9');
 box(10.45,4.99,-2,5.88,1.06,1.11,cement);
 for(const x of [8.45,10.44,12.47]){
  chair(p,x,4.47,-3.28,pine);monitor(p,x,6,-2,1.32);
  monitor(p,x,7.04,-4.61,1.72,line);
 }
 for(const x of [-20,0,20]){
  // Vehicle envelope is x ±5.6; all columns are outside.
  for(const k of [-1,1]){
   box(x+k*6.44,.111,-11.1,.15,.034,7.6,line);
   box(x+k*6.44,2.45,-7.04,.23,4.82,.21,pine);
   box(x+k*3.25,4.89,-6.87,6.63,.19,4.28,cement,k*.16);
   box(x+k*3.25,4.81,-4.74,6.64,.4,.19,pine,k*.16);
  }
  box(x,.111,-8.32,12.9,.034,.18,line);
  box(x,4.11,-4.74,3.01,.84,.16,brick);
  for(let i=0;i<8;i++)box(x-4+i,.115,-6.23,.52,.036,1.81,cement);
 }
 return p;
}
