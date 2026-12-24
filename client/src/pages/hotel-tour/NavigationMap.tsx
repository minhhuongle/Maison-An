import {useEffect,useRef,useState} from 'react';
import {storyBuilding as b, physicalFloor,level,fixtures,type Rect,type XY} from './building';
import {adminOffice,departments,rearWalls,linkWalls,rearFixtures,hallWalls,paRooms} from './pa01';
import {boardroom,executiveRooms} from './executiveLayout';
import {spots,type Target,type Journey,type Snapshot} from './journey';
import {useLandingLanguage} from '../../i18n/LandingLanguageContext';
import { gardenLawn, gardenPaths, shadeTrees } from './gardenLayout';

export function NavigationMap({state,world,compact=false,close,mapFloor}:{mapFloor?:Snapshot['floor'];state:Snapshot;world:Journey;compact?:boolean;close?:()=>void}){
  const lens=useRef<SVGGElement>(null);
  const player=useRef<SVGGElement>(null),route=useRef<SVGPolylineElement>(null);
  const [filter,search]=useState('');
  const {t,language}=useLandingLanguage();
  const floor=mapFloor??state.floor,management=state.management;
  const onFloor=state.floor===floor;
  const lobby=floor===1,internal=Boolean(management&&lobby),rooms=level(floor).kind==='room';
  const lift=b.lift,staff=b.staffLift;
  const bounds:Rect[]=[
    ...lobby?[...fixtures.lobby,...internal?[...rearWalls,...rearFixtures]:[[-2.9,-4.92,15.6,.18] as Rect]]:[],
    ...!lobby&&management?linkWalls:[],
    ...floor===6?[boardroom.bounds,...executiveRooms.map(r=>r.rect),...adminOffice.benches,...adminOffice.stations.flatMap(a=>[a.desk,a.chair])]:[],
    ...floor===5?[...fixtures.roof,b.rooftop.pool]:[],
    ...rooms&&state.roomId&&!state.suiteId?hallWalls(floor):rooms?[b.room.bounds,...b.room.furniture,[-2.1,3.45,8.5,.18] as Rect]:[]
  ];
  useEffect(()=>{
    function tick(){
      const {at,look}=world.actor;
      const cam=world.watchCamera;
      lens.current?.setAttribute('transform','translate('+cam.x+' '+cam.z+') rotate('+(-cam.look*180/Math.PI)+')');
      player.current?.setAttribute('transform','translate('+at.join(' ')+') rotate('+(-look*180/Math.PI)+')');
      route.current?.setAttribute('points',[at,...world.routeGuide()].map(p=>p.join(',')).join(' '));
    }
    tick();
    const timer=setInterval(tick,100);
    return ()=>clearInterval(timer);
  },[world,onFloor,mapFloor]);
  const arrival=lobby&&onFloor&&state.stage==='arrival';
  const svg=<svg viewBox={arrival?(internal?'-25 -21 40 40':'-15 -10 30 29'):lobby&&internal?'-25 -21 39 33':floor===6?'-14 -13 28 25':lobby?'-14 -14 28 27':'-14 -13 28 21'} role="img" aria-label={t('Sơ đồ tầng')}>
    {internal&&<rect x={-23.6} y={-19.25} width={30.8} height={14.3} fill="#faf6f0"/>}
    <rect x="-10.8" y={internal?-13.62:-7.7} width="21.6" height={internal?19.5:13.6} fill="#faf6f0"/>
    {management&&<rect x="7.6" y="-12.7" width="3.2" height="8" fill="#faf6f0"/>}
    {lobby&&<rect x="-12" y="5.8" width="24" height="6.3" fill="#dfded4"/>}
    {arrival&&<g data-promenade="">
      {[gardenLawn,...gardenPaths].map(([x,z,w,d],i)=><rect key={i} x={x-w/2} y={z-d/2} width={w} height={d} fill={i?'#faf6f0':'#93b36a'}/>)}
      {[-1,1].map(side=><g key={side}>{shadeTrees.map(([x,z,h])=>
        <circle key={x} cx={side*x} cy={z} r={h*.28} fill="#27664b"/>)}</g>)}
    </g>}
    {bounds.map(([x,z,w,d],i)=><rect key={i} x={x-w/2} y={z-d/2} width={w} height={d} fill={w>7&&d>4?'#eee3cc':'#ad9470'} stroke="#8c7043" strokeWidth=".06"/>)}
    {[...floor!==6?[lift]:[],...management?[staff]:[]].map(l=><rect key={l.x} data-anchor={l===staff?'staff':'guest'} x={l.x-l.w/2} y={l.z-l.d/2} width={l.w} height={l.d} rx=".12" fill={l===staff?'#956220':'#245352'}/>)}
    {!compact&&rooms&&state.roomId&&!state.suiteId&&paRooms.filter(r=>r.floor===floor).map(r=>
      <text key={r.roomId} textAnchor="middle" fontSize=".87" x={r.x} y={r.side*2.8+.26} fill="#0f172a">{r.roomId}</text>)}
    {internal&&departments.map(o=><g key={o.index} data-office={o.index}>
      <rect x={o.x-o.w/2} y={o.z-o.d/2} width={o.w} height={o.d} fill="none" stroke="#ae925e" strokeWidth=".09"/>
      <circle cx={o.door[0]} cy={o.door[1]} r=".35" fill="#0f172a"/>
    </g>)}
    {mapFloor&&<g ref={lens}><path d="M0 1.1 L-1.1 -1.5 L0 -1 L1.1 -1.5 Z" fill="#b54e2d"/><circle r=".43" fill="white"/></g>}
    {onFloor&&<><polyline ref={route} fill="none" stroke="#ac6304" strokeLinejoin="round" strokeWidth=".32"/>
    {state.destination&&<circle cx={state.destination[0]} cy={state.destination[1]} r=".45" fill="#a26010"/>}
    <g ref={player}><path d="M0 1.3 L-.8 -.79 L0 -.45 L.8 -.79 Z" stroke="#fff" strokeWidth=".17" fill="#113f56"/></g></>}
  </svg>;
  if(compact)return svg;
  const entries=spots(state).filter(s=>!s.id.startsWith('mg-name')&&!s.id.startsWith('mg-seat')).map(s=>({
    name:t(s.label),go:()=>world.guideTo(s.id)
  }));
  if(arrival&&!state.greeting&&!state.entrance&&!state.panel&&!state.observation)
    entries.push({name:language==='en'?'Garden promenade':'Lối dạo sân vườn',go:()=>world.visitGarden()});
  if(internal&&state.stage!=='arrival')for(const d of departments)entries.push({name:d.name,go:()=>world.walk(d.approach as XY)});
  if(state.stage!=='arrival'&&!state.operations&&!state.water&&!state.panel){
    const trip=(targetFloor:Snapshot['floor'],id:Target,label:string)=>{
      if(floor!==targetFloor)entries.push({name:'→ '+physicalFloor[targetFloor]+' · '+label,go:()=>world.planTrip(targetFloor,id)});
    };
    trip(1,management?'mg-lobby':'desk','Quầy lễ tân');
    if(management)trip(6,'mg-entry','Phòng họp');
    if(management||state.checkedIn||state.dayPass)trip(5,management?'mg-pool':state.dayPass?.service==='tea'?'tea-host':'ladder','Sân thượng');
    if(state.assigned&&state.keycard)trip(state.assigned,'locker','Phòng của tôi');
  }
  return <section className="ma-map">
    <strong>{physicalFloor[floor]} · {t(level(floor).name)}</strong>
    {svg}
    <input type="search" placeholder="Tìm điểm đến" aria-label="Tìm điểm đến" value={filter} onChange={e=>search(e.target.value)}/>
    <div>{entries.filter(d=>d.name.toLocaleLowerCase().includes(filter.toLocaleLowerCase())).map(d=>
      <button type="button" key={d.name} onClick={()=>{close?.();d.go()}}>{d.name}</button>)}</div>
    {internal&&state.stage==='lobby'&&<button type="button" disabled={world.delivery?.active}
      onClick={()=>{close?.();world.receiveDelivery();}}>{world.delivery?.active?'Đang tiếp nhận hàng':'Theo dõi chuyến giao hàng'}</button>}
    <button type="button" onClick={()=>{world.stopTrip();close?.()}}>Dừng dẫn đường</button>
  </section>;
}
