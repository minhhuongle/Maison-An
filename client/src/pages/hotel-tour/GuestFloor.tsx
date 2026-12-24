import {memo,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,InstancedMesh,Matrix4} from 'three';
import {counter} from './commerce/store';
import {guests} from './commerce/arrivals';
import {Label,Stairs} from './BuildingInterior';
import {level,type Floor} from './building';
import {FinishPlane} from './Finishes';
import {paRooms} from './pa01';
import {SetPieces,type Pieces} from './SetPieces';
import {Christmas} from './Christmas';

type Room=typeof paRooms[number];
const gold='#d9ae68',oak='#885338',walnut='#583522',ivory='#fff5db';
const palette=(floor:Floor)=>floor===2?['#185153','#79a399']:floor===3?['#1e3957','#7995a8']:['#722d38','#c88c65'];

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
  const twin=bed==='Twin',shift=lounge?-.48:0;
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
  if(lounge){
    box(u,.31,3.07,.56,.55,1.5,accent);
    box(u+.24,.61,3.07,.13,.49,1.5,cloth);
    for(const k of [-1,1])box(u,.59,3.07+k*.64,.54,.19,.2,cloth);
    round(u-.61,.26,3.07,.49,.45,oak);
  }
  if(dining){
    round(u-.37,.34,1.46,.72,.64,walnut);
    round(u-.37,.69,1.46,.77,.08,'#e8bc7e');
    for(const k of [-1,1])round(u-.37+k*.52,.24,1.46,.34,.44,cloth);
  }
}

export const GuestFloor=memo(function GuestFloor({floor,compact=false}:{floor:Floor;compact?:boolean}){
  const rooms=useMemo(()=>paRooms.filter(r=>r.floor===floor),[floor]);
  const panel=useGuestDoors(rooms);
  const first=rooms[0],last=rooms[rooms.length-1];
  const start=first.x-first.width/2,end=last.x+last.width/2;
  const build=useMemo(()=>(p:Pieces)=>{
    const [accent]=palette(floor);
    p.add('box',[0,.025,0],[18.5,.032,1.96],accent);
    for(const k of [-1,1]){
      for(const edge of [.84,.91])p.add('box',[0,.05,k*edge],[18.45,.012,.025],gold);
      p.add('box',[k*(level(floor).width/2-.09),.38,-.9],[.14,.76,13.32],ivory);
    }
    for(const room of rooms)if(room.side===1){
      const x=room.x-room.width/2;
      p.add('star',[x,.065,0],[.44,.44,.05],gold,[-Math.PI/2,0,Math.PI/2]);
    }
    rooms.forEach(r=>furnish(p,r,r.x===last.x));
  },[floor,rooms,last]);
  return <group name={'guest-floor/'+floor}>
    {[-1,1].map(k=><FinishPlane key={k} area={[(start+end)/2,k*first.rect[1],end-start,first.rect[3]]} kind={floor===4?'walnut':'timber'} y={.018}/>)}
    <group ref={panel}><SetPieces name="rooms" build={build}/></group>
    {!compact&&<>
      <Stairs/>
      {rooms.map(({roomId,door})=><group name={'door/'+roomId} key={roomId} position={[door[0],0,door[1]]}>
        <Label text={roomId} at={[0,.082,-Math.sign(door[1])*.62]} width={.87} height={.75} rotation={[-Math.PI/2,0,Math.PI/2]}/>
      </group>)}
      <Christmas area="landing"/>
    </>}
  </group>;
});
