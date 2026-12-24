import {memo} from 'react';
import {SetPieces,type Pieces} from './SetPieces';
import {staffBlock} from './pa01';

const west=staffBlock[0]-staffBlock[2]/2-3.9,east=17.7;
export const quay=staffBlock[1]-staffBlock[3]/2-3.4;
const road='#484c52',curb='#dcccb4',paint='#f4e7c2',paving='#b7ab98';
function streets(p:Pieces){
  function block(x:number,y:number,z:number,w:number,h:number,d:number,c:string){
    p.add('box',[x,y,z],[w,h,d],c);
  }
  function lane(x:number,z:number,w:number,d:number,y:number){
    block(x,y-.075,z,w,.15,d,road);
  }
  function lamp(x:number,z:number){
    p.add('drum',[x,1.37,z],[.117,2.69,.117],'#37433d');
    block(x,2.75,z,.46,.097,.46,'#34413d');
    p.ball(x,2.61,z,.37,'#ffdfa3',true);
  }
  function tree(x:number,z:number,scale=1){
    block(x,.105,z,1.41,.17,1.4,'#687b50');
    p.add('drum',[x,.85,z],[.24,1.6,.24],'#744930');
    p.add('ball',[x,1.99*scale,z],[2.14*scale,2.6*scale,2.02*scale],'#336b45');
    p.add('ball',[x+.31,2.62*scale,z+.14],[1.65*scale,1.86*scale,1.54*scale],'#72a651');
  }
  // Two bridges carry the side streets past the river to the far bank.
  for(const x of [west,east]){
    const width=x===east?6.84:4.66;
    lane(x,-8.83,width,57.58,.034);
    for(const side of [-1,1]){
      const edge=x+side*(width/2+.33);
      block(edge,.008,-30,.67,.239,11.49,paving);
      block(edge,.59,-30,.091,.089,11.56,'#6c5947');
      for(let i=-5;i<=5;i++)block(edge,.33,-30+i,.085,.6,.09,curb);
      for(const z of [-35.3,-24.98])lamp(edge,z);
      for(const [a,b] of [[-19.82,-12.9],[-5.01,7.58],[12.47,17.52]]){
        const start=x===west&&a===-5.01?1.21:a;
        block(edge,.025,(start+b)/2,.59,.128,b-start,paving);
      }
    }
    for(let z=-34;z<18;z+=2.7){
      if(Math.abs(z-quay)<2.9||x===west&&Math.abs(z+1.7)<2.9||x===east&&Math.abs(z-10)<2.3)continue;
      block(x,.046,z,.085,.01,1.21,paint);
    }
    for(const z of [-18.8,16.6]){
      for(let i=-4;i<=4;i++)block(x,.05,z,.25,.012,1.57,paint);
    }
  }
  // The short west drive bends around the office footprint, never through it.
  lane(-17.7,9,6.81,21.92,.031);
  lane(-21.95,-1.62,15.8,4.46,.036);
  for(let i=0;i<5;i++){
    block(-17.7,.045,1.97+i*3,.082,.011,1.32,paint);
    block(-22.8+i*1.27,.051,-1.62,.69,.011,.08,paint);
  }
  block(-19.73,.039,-4.29,10.55,.14,.76,paving);
  // Quayside, boulevard extensions and connecting cross streets.
  lane(0,quay,126,4.36,.039);
  lane(0,19.95,126,4.66,.018);
  lane(0,-37.65,126,4.15,.04);
  lane(0,35,126,4.26,.041);
  for(const side of [-1,1]){
    lane(side*48,6,4.51,58,.031);
    block(side*55,-.48,.9,16,.94,43.6,paving);
    for(const x of [side*51.47,side*44.61]){
      block(x,.016,-1.1,1.84,.078,37.13,'#77985a');
      for(let j=0;j<8;j++)tree(x,-17+j*4.54,.87);
    }
    for(let j=0;j<5;j++)lamp(side*50.73,-14+j*7.75);
    for(const z of [0,8,16]){
      block(side*37.52,.019,z,16.35,.062,1.46,paving);
      for(const x of [31.6,38.2,42.4])tree(side*x,z-1.29,.8);
    }
    for(let i=0;i<19;i++)block(side*48,.05,-19+i*2.85,.081,.01,1.23,paint);
  }
  for(const z of [quay,-37.65,35]){
    for(let i=-20;i<=20;i++){
      const x=i*3;
      if([west,east,-48,48].some(c=>Math.abs(x-c)<3.36))continue;
      block(x,.057,z,1.44,.012,.084,paint);
    }
  }
  for(const [a,b] of [[-62,-30.6],[-24.44,13.65],[21.84,45.12],[50.9,62]]){
    const x=(a+b)/2;
    block(x,.013,-19.96,b-a,.14,.93,paving);
    block(x,-.47,-25.45,b-a,1.14,1.3,paving);
    block(x,.57,-25.98,b-a,.089,.09,'#574d3d');
    block(x,.113,-24.86,b-a,.14,.13,curb);
    for(let u=a+.43;u<b;u+=1.77)block(u,.31,-25.98,.074,.56,.074,curb);
    for(let u=a+1.6;u<b-1;u+=6.16){
      lamp(u,-25.69);
      tree(u,-19.93,.72);
    }
    for(let i=-3;i<=3;i++)block(a+1.31,.055,quay,1.65,.01,.26,paint);
  }
  // Paved receiving bay, painted loading zone and corner gardens.
  block(12.57,-.026,-9,3.29,.129,7.36,'#8c877e');
  for(const z of [-11.54,-6.49])block(12.59,.055,z,3.17,.018,.095,paint);
  for(const x of [-31.47,22.91]){
    for(let i=0;i<5;i++){
      tree(x,i*4.18-3.4);
      if(i%2===0)lamp(x+1.3,i*4.18-3.83);
    }
  }
  for(const x of [-48,48]){
    for(let j=0;j<3;j++)block(x,.052,24.3+j*2.89,.085,.013,1.21,paint);
  }
  // Far-bank promenade with an opening at each bridge.
  for(let i=-10;i<=10;i++){
    const x=i*5.7;
    if(Math.abs(x-east)<4.5||Math.abs(x-west)<3.84)continue;
    block(x,.035,-35.47,5.68,.13,1.14,paving);
    tree(x,-35.44,.74);
    lamp(x+1.95,-35.35);
  }
}
export const Neighbourhood=memo(function Neighbourhood(){
  return <SetPieces name="Riverside streets" build={streets}/>;
});
