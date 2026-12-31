import {memo} from 'react';
import {firBases,levels} from './building';
import {SetPieces,type Pieces} from './SetPieces';

const pine='#124331',spruce='#216044',red='#ab1633',gold='#f3b749',light='#fff0b1';
function bow(p:Pieces,x:number,y:number,z:number,w:number){
  for(const side of [-1,1]){
    p.add('ball',[x+side*w*.24,y,z],[w*.57,w*.39,w*.28],red,[0,0,.34*side]);
    p.add('box',[x+side*w*.14,y-w*.24,z],[w*.16,w*.48,w*.08],red,[0,0,.38*side]);
  }
  p.ball(x,y,z+.05,w*.26,gold);
}

function fir(p:Pieces,x:number,y:number,z:number,height:number,width:number){
  const h=height/3;
  p.add('drum',[x,y+.035,z],[width,.055,width],red);
  p.add('drum',[x,y+.23*h,z],[width*.27,.46*h,width*.27],'#855135');
  for(let layer=0;layer<4;layer++){
    const base=y+(.39+layer*.49)*h,r=width*(.49-layer*.083);
    const rise=(layer===3?.87:1.03)*h;
    p.add('cone',[x,base+rise/2,z],[2*r,rise,2*r],layer%2?spruce:pine);
    const count=32-4*layer;
    for(let i=0;i<count;i++){
      const a=2*Math.PI*i/count+.32*layer;
      const t=.12+.135*Math.sin(2*a+layer)**2;
      const radius=r*(1.02-t),dx=Math.cos(a),dz=Math.sin(a);
      p.ball(x+dx*radius,base+rise*t,z+dz*radius,.052*h,i%2?gold:light,true);
      if(i%3===0)p.ball(x+dx*r*.94,base+.07*h,z+dz*r*.94,.137*h,(i+layer)%2?red:gold);
    }
  }
  for(const angle of [0,Math.PI/2])p.add('star',[x,y+2.8*h,z],[.43*h,.43*h,.43*h],'#ffcd57',[0,angle,0]);
  for(let i=0;i<5;i++){
    const a=i*1.31,u=x+width*.33*Math.cos(a),v=z+width*.33*Math.sin(a);
    const w=(i%2?.31:.36)*h,b=(.21+i%3*.057)*h;
    p.add('box',[u,y+.06+b/2,v],[w,b,w],[red,'#ffead3','#29684a'][i%3]);
    p.add('box',[u,y+.06+b/2,v],[w+.012,b+.014,.061],gold);
    p.add('box',[u,y+.06+b/2,v],[.061,b+.015,w+.012],gold);
    bow(p,u,y+.08+b,v,w*.66);
  }
}

function wreath(p:Pieces,x:number,y:number,z:number,r:number,front=1){
  for(let i=0;i<28;i++){
    const a=i*Math.PI/14,u=x+r*Math.sin(a),v=y+r*Math.cos(a);
    p.ball(u,v,z,.56*r,i%2?pine:spruce);
    if(i%2===0)p.ball(u,v,z+front*.24*r,.2*r,i%4?red:light,i%4===0);
  }
  bow(p,x,y-r,z+.3*front*r,1.42*r);
}

function swag(p:Pieces,x:number,y:number,z:number,width:number,dips:number,front=1,sag=.21){
  const count=Math.ceil(width/.096);
  for(let i=0;i<=count;i++){
    const t=i/count,u=x+width*(t-.5),v=y-sag*Math.sin(t*dips*Math.PI)**2;
    p.ball(u,v,z,.19,i%2?spruce:pine);
    if(i%2===0)p.ball(u,v-.052,z+front*.077,i%4?.052:.087,i%4?light:i%8?red:gold,!!(i%4));
  }
  for(let i=0;i<=dips;i++)bow(p,x+width*(i/dips-.5),y,z+front*.108,.32);
}

const decorations={
  balconies(p:Pieces){
    // Dress the actual balcony rails from PA01, including the recessed fifth floor.
    for(const floor of levels){
      if(floor.kind!=='room'&&floor.kind!=='executive')continue;
      const z=6+1.05,y=floor.elevation+.83;
      const w=floor.width-4.2,bays=floor.kind==='executive'?9:w<16?8:10;
      swag(p,0,y,z,w,bays,1,.28);
      // The hotel core is centred at z = -.95. Match the opposite balcony rail.
      swag(p,0,y,-14.4-z,w,bays,-1,.28);
      for(let i=0;i<bays;i++){
        const mid=w*((i+.5)/bays-.5);
        p.ball(mid,y-.34,z+.11,.19,'#ffe19a',true);
        bow(p,mid,y-.27,z+.16,.39);
      }
      for(const side of [-1,1]){
        const x=side*(floor.width/2+1.05),d=floor.depth-4.2;
        for(let i=0;i<=70;i++){
          const t=i/70,v=-7.2+d*(t-.5),h=y-.29*Math.sin(5*Math.PI*t)**2;
          p.ball(x,h,v,.205,i%2?spruce:pine);
          if(i%2===0)p.ball(x+side*.085,h-.067,v,i%14?.093:.19,i%14?light:red,!!(i%14));
        }
      }
      if(floor.kind==='executive'){
        wreath(p,0,y+1.63,z,.94);
        for(const side of [-1,1])for(let i=1;i<=4;i++){
          const x=side*i*w/bays,drop=i%2?1.24:1.89;
          p.add('drum',[x,y+3.19-drop/2,z-.39],[.024,drop,.024],gold);
          p.add('star',[x,y+3.19-drop,z-.39],[.74,.74,.74],'#ffdc81');
        }
      }
    }
  },
  entrance(p:Pieces){
    for(const [x,z,w] of firBases.arrival)fir(p,x,.085,z,3.72,w);
    swag(p,0,3.17,9.01,7.04,4,1,.12);
    for(const side of [-1,1]){
      wreath(p,side*2.96,2.44,7.66,.34);
      for(const offset of [2.59,3.34])for(let i=0;i<44;i++){
        const a=i*.43;
        p.ball(side*offset+.166*Math.cos(a),.59+i*.047,7.43+.166*Math.sin(a),i%4?.112:.078,i%4?pine:light,i%4===0);
      }
    }
  },
  lobby(p:Pieces){
    for(const [x,z,w] of firBases.lobby)fir(p,x,0,z,2.62,w);
    for(const side of [-1,1])wreath(p,-4.84+side*1.8,1.41,-4.68,.36);
    swag(p,-4.84,2.68,-4.68,5.17,3);
    swag(p,2.54,.86,-1.91,3.94,2,1,.09);
    swag(p,1.48,.89,-2.6,3.14,2,1,.08);
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const x=side*(2.5+i*.52),drop=i===1?.78:.5;
      p.add('drum',[x,2.72-drop/2,1.25],[.018,drop,.018],gold);
      p.add('star',[x,2.72-drop,1.25],[.32,.32,.32],'#ffda82');
    }
    for(const side of [-1,1])wreath(p,side*3.75,1.74,5.62,.46,-1);
  },
  hall(p:Pieces){
    for(const x of [1.08,4.47])wreath(p,x,1.48,1.39,.31);
    swag(p,4.23,2.15,1.36,2.76,2);
    wreath(p,.65,1.46,3.18,.31,-1);
    swag(p,-4.49,2.14,3.19,2.82,2,-1);
  },
  landing(p:Pieces){
    fir(p,-8.49,0,3.78,2.26,1.44);
    fir(p,8.76,0,3.78,2.22,1.38);
    for(const side of [-1,1]){
      swag(p,.5,1.1,side*5.64,14,8,-side,.105);
    }
  }
};

import {createContext,useContext} from 'react';
export const Festive=createContext(true);
export const Christmas=memo(function Christmas({area}:{area:keyof typeof decorations}){
  if(!useContext(Festive))return null;
  return <SetPieces name={'Christmas/'+area} build={decorations[area]}/>;
});

export const DoorWreath=memo(function DoorWreath(){
  if(!useContext(Festive))return null;
  return <SetPieces name="Christmas/wreath" build={doorWreath}/>;
});
function doorWreath(p:Pieces){wreath(p,0,1.1,.13,.21);}
