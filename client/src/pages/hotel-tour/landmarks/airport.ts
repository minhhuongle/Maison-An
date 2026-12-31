import {Drawing,chair,monitor,type Profile} from './draw';
const snow='#f3f9ff',blue='#0284C7',amber='#F59E0B',beam='#9caebd',ink='#163653',sky='#79c6e9';
export const aviation={
 facadeStyle:'swept-wing',roofProfile:'curved-shell-and-tower',floorPalette:[snow,blue,amber],
 columnGrid:[-16,-10,-5,5,10,16],circulationType:'concourse-escalator',lightingMood:'apron-beacons',
 floors:['Đến & Hành lý','Check-in & An ninh','Khởi hành & Duty-Free','Đài quan sát']
} satisfies Profile;
export function airport(detail:boolean){
 const p=new Drawing(aviation,4.48,7),{box,glass,round,light}=p;
 const H=4.74;
 for(let i=0;i<3;i++){
  const y=i*H;
  p.slab(y,33.8,11.42,snow,i?[8.15,15.08,-1.41,1.06]:undefined);
  for(const x of aviation.columnGrid)round(x,y+H/2,-5.15,.43,H,.43,beam);
  for(const k of [-1,1]){
   box(k*9.53,y+2.33,-5.31,14.27,4.41,.16,blue);
   glass(k*16.62,y+2.38,0,.19,4.65,10.87,sky);
   for(let j=0;j<7;j++){
    const x=k*(3.28+2.06*j);
    glass(x,y+2.34,5.28,2.04,4.36,.14,sky);
    box(x+k*1.04,y+2.34,5.37,.11,4.55,.19,beam);
    box(x,y+2.43,-5.11,1.96,3.31,.13,'#8ec9df');
   }
  }
  box(0,y+.09,4.23,33.74,.34,.37,blue);
  light(0,y+.29,4.24,33.61,.08,.18,amber);
  for(let j=-7;j<=7;j++)light(j*2.12,y+H-.31,-1.69,1.76,.077,.28,'#eafcff');
  if(i){
   glass(0,y+.86,3.87,33,1.17,.08,sky);
   box(0,y+1.45,3.87,33.1,.078,.12,beam);
  }
 }
 // Two sweeping cantilevers with deep blue ribs and illuminated leading edges.
 for(const k of [-1,1])for(let j=0;j<24;j++){
  const u=(j+.5)/24,x=k*u*19.74,y=14.35+3.18*u*u;
  const a=k*Math.atan(6.36*u/19.74);
  box(x,y,0,.91,.37,13.58,snow,a);
  box(x,y-.29,2.67,.92,.23,.47,blue,a);
  light(x,y-.13,4.12,.92,.11,.23,amber,a);
  if(j%4===2)box(x,y-.42,0,.27,.4,13.41,beam,a);
 }
 // Observation deck reached by the west core. The controller occupies this floor.
 const x=-9;
 box(x,15.86,-.91,4.63,2.47,4.9,beam);
 // Enclose the express lift through the roof, with a glazed link to the tower.
 box(-13.94,15.96,-3.3,3.64,4.12,3.9,blue);
 box(-12.7,17.34,-2.45,4.87,.28,2.91,snow);
 glass(-12.7,18.55,-1.04,4.82,2.2,.1,sky);
 box(-12.7,19.7,-2.45,4.87,.18,2.91,beam);
 for(const k of [-1,1])box(-13.94+k*.61,18.47,-1.32,1.19,2.21,.1,beam);
 for(const k of [-1,1])round(k*5.38,14.79,4.29,.12,1.45,.12,beam);
 round(x,17.17,-.91,10.03,.49,7.73,blue);
 round(x,17.48,-.91,9.81,.23,7.53,snow);
 round(x,21.44,-.91,10.58,.43,8.35,ink);
 for(let j=0;j<14;j++){
  const a=j*Math.PI/7;
  round(x+4.74*Math.cos(a),19.5,-.91+3.57*Math.sin(a),.17,3.89,.17,beam);
  if(Math.sin(a)<0)box(x+4.77*Math.cos(a),19.49,-.91+3.57*Math.sin(a),2.11,3.68,.12,sky,0,0,-a+Math.PI/2);
 }
 glass(x,19.39,2.29,7.32,3.61,.09,sky);
 round(x,22.74,-.91,.21,2.51,.21,beam);p.ball(x,24.02,-.91,.41,amber);
 for(const dx of [-2.17,0,2.17]){
  box(x+dx,18.15,1,2.11,1.04,.99,ink);monitor(p,x+dx,19,1,1.19);
 }
 if(!detail)return p;
 for(let i=0;i<2;i++){
  const dir=i?-1:1,a=dir*Math.atan2(H,6.93);
  for(let j=0;j<22;j++){
   const u=(j+.5)/22;
   box(11.615+dir*(u-.5)*6.93,i*H+.06+u*H,-.175,.325,.24,2.37,ink);
  }
  for(const z of [-1.34,.98]){
   glass(11.615,(i+.5)*H+.56,z,8.35,.81,.06,sky,a);
   box(11.615,(i+.5)*H+1.02,z,8.4,.14,.13,amber,a);
  }
 }
 for(let i=0;i<3;i++){
  const y=i*H;
  box(-13.94,y+2.34,-3.3,3.64,H,3.9,snow);
  for(const k of [-1,1])box(-13.94+k*.59,y+1.77,-1.29,1.14,3.34,.1,beam);
  light(-13.94,y+3.84,-1.19,1.08,.31,.13,blue);
 }
 // Belt with slats, cases and handles. Centre aisle is the actual passenger route.
 for(const k of [-1,1])round(-7.61+k*3.32,.53,.41,2.7,.76,2.7,ink);
 box(-7.61,.54,.41,6.84,.79,2.68,ink);
 for(let i=0;i<19;i++)box(-10.78+i*.355,.96,.41,.3,.06,2.6,beam);
 for(let j=0;j<5;j++){
  const x=-11.54+j*1.86,z=j%2?-.18:1.02;
  box(x,1.44,z,1.25,.94,.74,[blue,amber,ink][j%3]);
  box(x,1.98,z,.46,.13,.16,ink);
 }
 for(const x of [5,8,11,14]){
  box(x,.92,2.07,2.58,1.54,1.48,blue);
  monitor(p,x+.46,2.24,2,1.18);
  light(x,3.52,2.35,2.38,.45,.24,x===5?amber:sky);
 }
 // Security arches, tunnel scanner, kiosks and staffed desks.
 for(const x of [-10.82,-7.4,-4]){
  box(x,H+.89,1.16,3.11,1.43,1.41,snow);
  box(x,H+1.01,1.92,3.11,.97,.16,blue);
  monitor(p,x+.53,H+2.11,1.22);
  box(x,H+3.55,1,2.68,1.07,.12,ink);
  light(x,H+3.55,1.08,1.7,.23,.08,amber);
 }
 for(const x of [-1.38,.12]){
  box(x,H+1.21,2.09,.92,2.08,.8,blue);monitor(p,x,H+2.13,2.49,.88);
 }
 for(const x of [2.18,4.56,6.94])box(x,H+1.93,-.42,.32,3.55,.92,beam);
 box(4.56,H+3.77,-.42,5.11,.35,1.01,blue);
 box(5.81,H+1.24,1.64,2.71,2.08,1.72,ink);
 box(5.81,H+1.03,2.76,2.64,.24,1.57,beam);
 // T3 live FIDS mounts between duty free and the gate lounge.
 for(const x of [-10.29,-7.67]){
  box(x,2*H+1.83,.36,2.51,3.48,1.07,ink);
  for(let j=0;j<4;j++){
   light(x,2*H+.39+.73*j,1,2.44,.09,.34,'#ffdfab');
   for(let k=-2;k<=2;k++)round(x+k*.44,2*H+.72+.73*j,1,.28,.51,.27,k%2?amber:snow);
  }
 }
 for(let i=0;i<6;i++)for(const z of [1.97,-2.56])chair(p,5.66+1.65*i,2*H+.16,z,i%3?blue:ink);
 for(const x of [-4.21,4.21])box(x,2*H+.84,2.14,1.37,1.31,1.03,snow);
 return p;
}
