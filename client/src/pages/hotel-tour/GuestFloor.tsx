import {memo,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,InstancedMesh,Matrix4} from 'three';
import {counter} from './commerce/store';
import {guests} from './commerce/arrivals';
import {Label} from './BuildingInterior';
import {type Floor} from './building';
import {FinishPlane} from './Finishes';
import {paRooms} from './pa01';
import {SetPieces,type Pieces} from './SetPieces';


type Room=typeof paRooms[number];
const gold='#d9ae68',oak='#885338',walnut='#583522',ivory='#fff5db';
const palette=(floor:Floor)=>floor===2?['#a46339','#ecd2a5']:floor===3?['#1e3957','#7995a8']:floor===8?['#42736d','#f0eee8']:['#722d38','#c88c65'];

// Keep both existing door pieces in the original batch. Pivot only their transforms.
function useGuestDoors(rooms:Room[]){
  const root=useRef<Group>(null);
  const doors=useMemo(()=>rooms.map(r=>({r,angle:0,leaf:-1})),[rooms]);
  const matrix=useMemo(()=>new Matrix4(),[]);
  useFrame((_,dt)=>{
    const mesh=root.current?.getObjectByName('box') as InstancedMesh|undefined;
    if(!mesh)return;
    const d=counter.read().book?.arrivals;
    for(const door of doors){
      const {r}=door;
      if(door.leaf===-1){
        door.leaf=-2;
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,matrix);
          const a=matrix.elements;
          if(Math.abs(a[12]-r.x)<.001&&Math.abs(a[13]-.21)<.001&&Math.abs(a[14]-r.door[1])<.001){door.leaf=i;break;}
        }
      }
      if(door.leaf<0)continue;
      const open=d?.cleaning?.room===r.roomId||guests(d).some(v=>v.room===r.roomId&&['hall','deliver','outHall'].includes(v.phase));
      const target=open?-r.side*1.54:0;
      if(target===door.angle)continue;
      door.angle+=Math.sign(target-door.angle)*Math.min(Math.abs(target-door.angle),dt*3.2);
      for(let i=0;i<2;i++){
        matrix.makeRotationY(door.angle);
        const a=matrix.elements;
        a[5]=i?.04:.42;
        a[8]*=i?.105:.09;a[10]*=i?.105:.09;
        matrix.setPosition(r.x-.5+.5*Math.cos(door.angle),i?.43:.21,r.door[1]-.5*Math.sin(door.angle));
        mesh.setMatrixAt(door.leaf+i,matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  });
  return root;
}
function furnish(p:Pieces,{x,door,width:w,side:s,rect,bed,lounge,dining,floor}:Room,last:boolean){
  const [accent,cloth]=palette(floor),d=rect[3],half=w/2;
  function box(u:number,y:number,v:number,a:number,b:number,c:number,color:string){
    p.add('box',[x+u,y,door[1]+s*v],[a,b,c],color);
  }
  function round(u:number,y:number,v:number,a:number,b:number,color:string){
    p.add('drum',[x+u,y,door[1]+s*v],[a,b,a],color);
  }
  for(const u of last?[-half,half]:[-half]){
    box(u,.4,d/2,.105,.8,d,'#f8e1bb');
    box(u,.825,d/2,.13,.05,d,walnut);
  }
  for(const k of [-1,1]){
    const u=k*(half+.55)/2;
    box(u,.3,0,half-.55,.6,.14,ivory);
    box(u,.62,0,half-.55,.04,.16,oak);
    box(k*.54,.34,0,.09,.68,.19,walnut);
    box(k*(half-.21),.53,d-.16,.31,1.06,.28,cloth);
  }
  box(0,.21,0,1,.42,.09,oak);
  box(0,.43,0,1,.04,.105,gold);
  box(0,.51,d-.04,w-.12,1.02,.1,'#9cc1c8');
  box(0,1.04,d-.04,w-.1,.06,.14,walnut);
  const twin=bed==='Twin',shift=lounge&&!twin&&floor!==4?-.35:0;
  const stone=floor===8?'#fff8e9':floor===4?'#ecd99f':floor===3?'#5e3b32':'#d3aa76';
  box(-half+.14,.7,2.3,.21,1.34,1,stone);
  box(-half+.24,.81,2.3,.05,.66,.94,'#17273c');
  box(half-.32,.51,1.14,.54,1,.62,stone);
  box(half-.32,1.14,1.14,.38,.26,.36,'#235564');
  box(-half+.24,.86,d-.55,.4,1.72,.74,stone);
  box(half-.56,.52,d-1.1,.04,1.04,1.94,'#b5dae0');
  box(half-.28,.08,d-1.07,.52,.12,1.81,ivory);
  // Keep the entry axis and the footprint of the mattress clear.
  if(floor===8||floor===4){
    const partition=floor===4?.68:.7;
    for(let i=0;i<5;i++)box(partition,.75,2.66+i*.33,.055,1.48,.06,gold);
    box(partition,1.49,3.32,.065,.05,1.45,stone);
    box(partition,.19,3.32,.14,.38,1.45,stone);
  }
  if(floor===3){
    box(-half+.34,1.02,.56,.07,.44,.66,walnut);
    box(-half+.39,1.02,.56,.05,.38,.59,'#85afbd');
    round(-half+.39,.99,1.12,.18,.37,gold);
  }
  if(floor===4){
    box(0,.05,d-.99,w,.1,.9,stone);
    box(0,.44,d-.54,w,.06,.06,gold);
    for(let j=-half;j<half;j+=.37)box(j,.26,d-.54,.035,.4,.035,gold);
  }
  const span=twin?2.25:1.76;
  box(shift,.045,d-1.74,span+.33,.03,2.86,gold);
  box(shift,.066,d-1.74,span+.25,.02,2.78,cloth);
  box(shift,.51,d-.39,span+.09,.98,.14,accent);
  box(shift,1,d-.39,span+.12,.04,.16,gold);
  for(const u of twin?[-.614,.614]:[shift]){
    const a=twin?.95:1.7;
    box(u,.21,d-1.53,a+.05,.29,2.11,walnut);
    box(u,.45,d-1.53,a,.26,2.09,'#fffdf2');
    box(u,.604,d-2.15,a+.01,.055,.39,accent);
    box(u,.64,d-2.02,a,.02,.035,gold);
    for(const j of twin?[0]:[-.4,.4])box(u+j,.65,d-.78,.72,.15,.42,ivory);
  }
  for(const k of twin?[0]:[-1,1]){
    const u=shift+k*1.105;
    box(u,.29,d-.79,twin?.24:.37,.53,.43,oak);
    if(k>=0){
      box(u,.593,d-.79,.22,.07,.19,'#142942');
      box(u-.065,.65,d-.79,.07,.05,.206,walnut);
      box(u+.04,.64,d-.79,.084,.014,.11,gold);
      continue;
    }
    round(u,.64,d-.79,.07,.22,gold);
    round(u,.79,d-.79,.22,.18,'#ffdf97');
  }
  // Writing desk, stool and a planted console either side of the entrance.
  box(-half+.38,.39,.74,.51,.72,1.11,oak);
  box(-half+.38,.77,.74,.55,.06,1.14,'#dca66c');
  box(-half+.38,.82,.74,.28,.04,.42,ivory);
  round(-half+.93,.23,.8,.41,.44,accent);
  const u=half-.4;
  round(u,.26,.54,.4,.49,gold);
  p.ball(x+u,.66,door[1]+s*.54,.56,'#34704d');
  if(twin){
    box(half-.28,.25,1.89,.42,.45,.8,cloth);
    box(half-.1,.5,1.89,.09,.48,.8,accent);
  }
  if(lounge&&!twin){
    box(u,.31,3.07,.56,.55,1.5,accent);
    box(u+.24,.61,3.07,.13,.49,1.5,cloth);
    for(const k of [-1,1])box(u,.59,3.07+k*.64,.54,.19,.2,cloth);
    round(u-.61,.26,3.07,.49,.45,oak);
  }
  if(dining&&w<4){
    round(-half+.48,.34,4.4,.7,.64,walnut);
    round(-half+.48,.69,4.4,.77,.08,ivory);
    for(const k of [-1,1])round(-half+.48,.24,4.4+k*.62,.34,.44,cloth);
  }else if(dining){
    round(u-.37,.34,1.46,.72,.64,walnut);
    round(u-.37,.69,1.46,.77,.08,'#e8bc7e');
    for(const k of [-1,1])round(u-.37+k*.52,.24,1.46,.34,.44,cloth);
  }
}

export const GuestFloor=memo(function GuestFloor({floor,compact=false}:{floor:Floor;compact?:boolean}){
  const rooms=useMemo(()=>paRooms.filter(r=>r.floor===floor),[floor]);
  const panel=useGuestDoors(rooms);
  const build=useMemo(()=>(p:Pieces)=>{
    for(const r of rooms){
      furnish(p,r,r.x===Math.max(...rooms.filter(o=>o.side===r.side).map(o=>o.x)));
      const {x,width,door,side,rect}=r;
      const box=(dx:number,y:number,d:number,w:number,h:number,b:number,c:string)=>
        p.add('box',[x+dx,y,door[1]+side*d],[w,h,b],c);
      const u=width/2-.72;
      box(u,1,4.8,1.1,2.0,1.95,walnut);
      for(const k of [-1,1])box(u-.56,1,4.8+k*.46,.04,1.89,.86,oak);

      if(rect[3]>10){
        box(0,.05,7.68,4.7,.04,2.92,r.vip?'#984a59':'#4e7174');
        box(-1.67,.39,7.62,.82,.68,2.31,ivory);
        box(-2.02,.87,7.62,.22,.49,2.31,palette(r.floor)[0]);
        box(-.32,.32,7.66,1.1,.55,1.4,walnut);
      }
    }
  },[rooms]);
  return <group name={'guest-floor/'+floor}>
    {rooms.map(r=><FinishPlane key={r.roomId} area={r.rect} kind={floor===8?'stone':'timber'} y={.018}/>)}
    <group ref={panel}><SetPieces name="rooms" build={build}/></group>
    {!compact&&<>

      {rooms.map(({roomId,door,side,vip})=><group name={'door/'+roomId} key={roomId} position={[door[0],0,door[1]]}>
        <Label text={roomId+(vip?" VIP":"")} at={[0,.082,-side*.62]} width={.87} height={.75} rotation={[-Math.PI/2,0,Math.PI/2]}/>
      </group>)}

    </>}
  </group>;
});
