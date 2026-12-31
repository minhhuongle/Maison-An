import {Drawing} from './draw';
const cream='#FFF0D5',jade='#20544F',brass='#B18B4C',wood='#875A3E';
export function skySpa(detail:boolean){
 const p=new Drawing({
  facadeStyle:'Aurelia colonnade',roofProfile:'Spa garden balcony',
  floorPalette:[cream,jade,brass,wood],columnGrid:[-6.81,-3.32,.18,3.9,6.86],
  circulationType:'Spa stair to reading terrace',lightingMood:'Champagne cove lighting',
  floors:['Spa · Quầy nước & thay đồ','Vườn đọc sách']
 },-2.24,6,true);
 const {box,round,glass}=p;
 // Local origin (-4,-15). Only the narrow service wing has an upper floor.
 // Keep the landing and its flight clear of the conservatory to the south.
 box(-1.33,3.82,-3.64,13.94,.24,3.72,cream);
 box(7.54,3.82,-3.64,1.52,.24,3.72,cream);
 box(6.21,3.82,-4.55,1.14,.24,1.9,cream);
 for(const x of [-8.1,5.54,8.1])for(const z of [-5.27,-1.95])round(x,1.85,z,.22,3.7,.22,jade);
 for(let j=0;j<19;j++){
  const z=3.62-j*.39;
  box(6.21,(j+.5)*3.94/19,z,1.08,3.94/19,.40,cream);
  if(j%3===0)for(const x of [5.67,6.75])round(x,.55+j*3.94/19,z,.06,1.08,.06,brass);
 }
 for(const x of [5.67,6.75])box(x,3,.08,.075,.075,8.22,brass,0,.49);
 for(const x of [-8.24,8.24])glass(x,4.47,-3.67,.07,1.06,3.6,'#a5c3be');
 glass(0,4.47,-5.43,16.5,1.06,.07,'#a5c3be');
 glass(-1.33,4.47,-1.84,13.94,1.06,.07,'#a5c3be');
 glass(7.54,4.47,-1.84,1.52,1.06,.07,'#a5c3be');
 for(const x of p.profile.columnGrid){
  box(x,4.18,-4.86,2.65,.46,.74,wood);
  for(let i=-1;i<=1;i++)p.ball(x+i*.76,4.51,-4.86,.74,jade);
  if(x<5){
   box(x,4.19,-3.86,2.55,.46,.66,cream);
   box(x,4.53,-4.12,2.55,.48,.14,wood);
   if(detail)round(x,4.29,-2.93,.73,.69,.73,brass);
  }
 }
 box(1,1.61,-5.09,8.51,3.22,.2,jade);
 for(let i=0;i<8;i++){
  box(-2.55+i,1.41,-4.76,.95,2.71,.51,cream);
  round(-2.28+i,1.41,-4.44,.08,.22,.08,brass);
 }
 box(1,.61,-3.21,5.8,1.22,1.04,wood);box(1,1.26,-3.21,6,.12,1.21,cream);
 for(let i=0;i<5;i++)round(2.9-i*.28,1.57,-3.31,.18,.49,.18,i%2?jade:brass);
 return p;
}
