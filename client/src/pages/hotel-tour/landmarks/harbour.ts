import {Drawing,chair,monitor} from './draw';

const stone='#F2EBDA',sea='#0369A1',buoy='#FB923C',gold='#EAB308';
export function harbour(detail:boolean){
 const p=new Drawing({
  facadeStyle:'Ocean liner promenade',roofProfile:'Split sail sunshades',
  floorPalette:[stone,sea,buoy,gold],columnGrid:[-11,-6,6,11],
  circulationType:'Port-side stair and boarding gangway',lightingMood:'Warm pier lamps',
  floors:['Ga cảng · Vé & cầu tàu','Boong quan sát · Sảnh chờ']
 },4.26,8,true);
 const {box,round,light,glass}=p;
 // Keep the central three metres clear all the way from pier to kerb.
 p.slab(.02,25,10,stone);
 p.slab(4.32,25,10,stone,[-11.5,-9,-3.7,3.5]);
 for(const k of [-1,1]){
  // Front windbreak is cut away in section and returns on side/rear views.
  glass(k*6.8,6.89,4.83,11.34,3.81,.08,'#7ed4e8');
  for(let i=0;i<=5;i++){
   const x=1.16+i*2.27,cap=8.73+.011*x*x;
   round(k*x,(cap+4.43)/2,4.84,.11,cap-4.43,.11,sea);
  }
  box(k*6.77,5.49,4.92,11.39,.13,.09,gold);
  round(k*12.5,4.32,0,3.8,.24,10,stone);
  for(const x of [6,11.9])for(const z of [-4.28,4.05]){
   const cap=8.73+.011*x*x;
   round(k*x,(cap+.14)/2,z,.37,cap-.14,.37,sea);
   round(k*x,4.15,z,.49,.28,.49,gold);
  }
  box(k*6.9,2.14,-4.66,10.6,4,.16,sea);
  glass(k*6.9,2.16,-4.53,9.96,2.95,.14,'#aeeaff');
  for(const x of [3,5,7,9,11]){
   round(k*x,2.35,-4.27,1.25,.18,1.25,stone,Math.PI/2);
   round(k*x,2.35,-4.14,1,.14,1,sea,Math.PI/2);
  }
  box(k*5.24,.8,.72,5.98,1.32,1.42,sea);
  box(k*5.24,1.5,.72,6.23,.13,1.58,stone);
  light(k*5.24,1.22,1.46,5.98,.09,.05,gold);
  for(const x of [3.5,6.8])monitor(p,k*x,1.98,.69,.99);
  for(const z of [-4.87,4.11]){
   box(k*6.85,4.32,z,11.4,.37,.2,sea);
   box(k*6.85,5.54,z,11.4,.09,.09,gold);
   for(let i=0;i<8;i++)round(k*(1.22+i*1.61),4.98,z,.08,1.16,.08,sea);
  }
  // Wing canopies rise towards the sides, with canvas seams and drooping edges.
  for(let j=0;j<7;j++){
   const x=1+j*1.94,y=8.73+.011*x*x,a=k*Math.atan(.022*x);
   box(k*x,y,0,2.04,.16,10.96,j===5?sea:stone,a);
   box(k*x,y-.19,4.06,2.05,.37,.2,sea,a);
   if(detail)light(k*x,y-.19,.18,.08,.09,9.5,'#ffe5aa');
  }
  for(let j=0;j<5;j++)chair(p,k*(2.5+j*1.26),4.44,1.45,j===4?buoy:sea);
  box(k*6.92,4.39,4.16,11.37,.11,.12,gold);
  for(let i=0;i<12;i++){
   const t=i*Math.PI/6;
   box(k*8.8+.58*Math.cos(t),2.32+.58*Math.sin(t),4.02,.2,.34,.19,i%3?buoy:stone,t);
  }
  box(k*8.8,2.32,3.86,.14,3.62,.13,sea);
 }
 for(let j=0;j<18;j++)box(-10.25,.14+(j+.5)*4.3/18,3.38-j*.4,2.32,4.3/18,.42,stone);
 for(const x of [-11.36,-9.14]){
  box(x,3.27,-.02,.1,.12,8.39,gold,0,.539);
  for(let i=0;i<=6;i++)round(x,.68+i*.715,3.58-i*1.2,.078,1.06,.078,sea);
 }
 // Dockside crane, winch and bollards outside the passenger envelope.
 round(16,.36,1,2.35,.68,2.35,sea);
 round(16,5.27,1,.63,9.8,.63,gold);
 box(16,9.66,1,2.37,1.52,1.86,buoy);
 glass(16,9.86,1.98,1.92,.81,.08,'#a8eaff');
 box(13.1,11.42,1,9.1,.34,.49,gold,-.34);
 box(8.99,11.6,1,.065,2.6,.065,sea);
 box(8.99,10.23,1,.45,.41,.42,buoy);
 for(const x of [-12.1,12.1])for(const z of [2.5,-2.5]){
  round(x,.43,z,.33,.66,.33,sea);round(x,.78,z,.59,.16,.59,gold);
 }
 return p;
}
