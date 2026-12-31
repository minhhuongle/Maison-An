import {SITE_SCALE} from '../building';
import {Drawing,chair} from './draw';
const tile='#E8E6DC',steel='#334155',wine='#B91C1C',yellow='#FACC15';
const profile={
 facadeStyle:'Riveted train shed',roofProfile:'Barrel vault with clerestory',
 floorPalette:[tile,steel,wine,yellow],columnGrid:[-14,-9,-4,4,9,14],
 circulationType:'Mezzanine stairs over platform',lightingMood:'Warm station clock',
 floors:['Ke 1 · Tuyến Bắc Nam','Đại sảnh · Soát vé']
} as const;
export function railway(detail:boolean){
 const p=new Drawing(profile,5.33,7.6,true);
 const {box,round,glass,light}=p;
 box(0,.05,-1.9,111,.12,4.9,'#908f87');
 for(let i=-64;i<=64;i++)box(i*.86,.17,-1.9,.23,.14,3.25,'#73635c');
 for(const z of [-2.7,-1.1])box(0,.3,z,110,.14,.15,steel);
 box(0,.52,3,42,1.04,6.28,tile);
 box(0,1.06,.62,42,.05,.23,yellow);
 for(let i=-34;i<=34;i++)box(i*.6,1.07,1.01,.38,.04,.11,yellow);
 for(const x of [-45,-31,-18,18,31,45]){
  box(x,3.27,-4.13,.21,6.54,.2,steel);
  box(x,6.12,-2.73,.16,.18,3.33,steel);
  box(x,5.61,-1.9,.08,1.01,.08,steel);
 }
 box(0,5.1,-1.9,110,.05,.05,steel);
 for(const x of profile.columnGrid){
  box(x,4.69,-5.06,.36,9.38,.38,steel);
  if(x<0||x===14){
   box(x,3.11,5.15,.31,4.22,.31,steel);
   for(const side of [-1,1])box(x+side*.46,4.69,5.15,1.39,.18,.2,steel,side*.78);
  }
  for(let j=0;j<4;j++)if(detail)box(x,1.65+.53*j,-5.06,.23,.08,1.01,steel,.74);
 }
 for(const x of [-12,-7,-2,2]){
  for(const dx of [-1,0,1])chair(p,x+dx,1.04,2.16,steel);
  box(x,1.24,2.2,3.18,.14,.36,wine);
 }
 p.slab(5.3,29,12.6,tile,[4.8,12.6,2.15,4.97]);
 box(0,5.16,5.15,29,.34,.4,steel);
 box(0,5.17,-5.35,29,.35,.4,steel);
 for(let i=0;i<20;i++){
  const x=5+i*.38;
  box(x,1.04+(i+.5)*4.38/20,3.57,.39,4.38/20,2.58,tile);
  for(const z of [2.34,4.8])if(i%3===0)box(x,1.61+(i+.5)*4.38/20,z,.08,1.04,.08,steel);
 }
 for(const z of [2.34,4.8])box(8.65,4.23,z,8.87,.12,.12,wine,.524);
 for(const x of [-12,-10,-8,1,3,5]){
  box(x,5.94,1.1,.45,1.03,1.57,steel);light(x,6.46,1.6,.33,.05,.41,yellow);
  glass(x+.53,6.13,1.33,.68,.62,.12,'#99ddd9');
 }
 for(let i=0;i<5;i++)chair(p,8.15+i*1.24,5.42,-2.4,wine);
 for(const x of [-14.3,14.3]){
  box(x,7.04,4.95,.37,3.56,.37,steel);
  box(x,7.04,-5.5,.37,3.56,.37,steel);
 }
 for(const x of [-14.3,14.3])glass(x,7.04,0,.16,3.24,12.3,'#97b9cc');
 // Elliptic end arches, skylight strips and visible ribs at both ends.
 for(let i=0;i<28;i++){
  const a=i*Math.PI/28,b=(i+1)*Math.PI/28;
  const x=14.9*Math.cos(a),y=8.79+4.12*Math.sin(a);
  const dx=14.9*Math.cos(b)-x,dy=8.79+4.12*Math.sin(b)-y;
  const w=Math.hypot(dx,dy)+.08,r=Math.atan2(dy,dx);
  if(i>=11&&i<17)glass(x+dx/2,y+dy/2,0,w,.16,13.97,'#b7e6f8',r);
  else box(x+dx/2,y+dy/2,0,w,.23,13.97,tile,r);
  for(const z of [-6.72,4.95,6.72])box(x+dx/2,y+dy/2-.11,z,w,.46,.19,steel,r);
 }
 for(const z of [-5.5,4.87]){
  box(0,9.16,z,29,.27,.23,steel);
  for(let i=-6;i<=6;i++){
   const h=3.56*Math.sqrt(1-(i/7)**2);
   box(i*2,9.16+h/2,z,.1,h,.11,steel);
   box(i*2,9.16+h/2,z,Math.hypot(1.92,h),.09,.1,steel,(i%2?1:-1)*Math.atan2(h,1.92));
  }
 }
 round(0,10.55,5.04,3.14/SITE_SCALE,.21,3.14,wine,Math.PI/2);
 round(0,10.55,5.17,2.86/SITE_SCALE,.08,2.86,tile,Math.PI/2);
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6;
  box(1.22/SITE_SCALE*Math.sin(a),10.55+1.22*Math.cos(a),5.24,.07,.24,.05,steel,-a);
 }
 return p;
}
export function express(detail:boolean){
 const p=new Drawing({...profile,facadeStyle:'SE electric express'},0,0,true);
 const {box,round,light}=p;
 for(const x of [-10,0,10]){
  box(x,2.22,0,9.79,2.54,2.72,tile);
  box(x,3.53,0,9.68,.22,2.49,steel);
  box(x,1.44,0,9.81,.53,2.79,wine);
  for(const k of [-1,1]){
   for(let j=-2;j<=2;j++)box(x+j*1.17,2.59,k*1.38,1.01,1,.08,steel);
   for(const dx of [-3.79,3.79]){
    box(x+dx,2.2,k*1.4,1.07,2.41,.08,wine);
    box(x+dx,2.58,k*1.46,.69,.88,.06,steel);
    for(const w of [-.53,.53])round(x+dx+w,.74,k*.8,.75,.24,.75,steel,Math.PI/2);
   }
   if(detail)light(x,3.29,k*1.38,9.66,.08,.08,yellow);
  }
 }
 box(0,.97,0,29.5,.33,1.71,steel);
 box(14.87,2.62,0,.21,1.31,2.46,steel,0,0,-.14);
 for(const k of [-1,1]){
  light(15,1.57,k*.91,.18,.25,.39,yellow);
  for(const i of [-1,1])box(9+k*.6,4.34+i*.36,0,1.41,.1,.13,steel,-k*i*.54);
 }
 box(9,5.03,0,.74,.09,1.28,steel);
 return p;
}
