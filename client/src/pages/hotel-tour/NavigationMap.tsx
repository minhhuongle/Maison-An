import {useEffect,useRef,useState} from 'react';
import {doorWaypoints,facilities,roomCenters} from './spine';
import {spinePartitions} from './spine';
import {publicBaths,ensuite} from './wetPlan';
import {paRooms} from './pa01';
import {spineZ} from './pa01';
import {stairIndex,stairHole,rearBay} from './coreLayout';
import {terraceFront,PLAN_BOUNDS as B,storyBuilding as b, physicalFloor,level,fixtures,type Rect,type XY} from './building';
import {adminOffice,departments,rearWalls,rearFixtures,hallWalls} from './pa01';
import {gardenPool,hallNames,tableSites,chairOffice} from './estate';
import {boardroom,executiveRooms} from './executiveLayout';
import {spots,type Target,type Journey,type Snapshot} from './journey';
import {useLandingLanguage} from '../../i18n/LandingLanguageContext';
import { gardenLawn, gardenPaths, shadeTrees } from './gardenLayout';

export function NavigationMap({state,world,compact=false,close,mapFloor,survey=false}:{survey?:boolean;mapFloor?:Snapshot['floor'];state:Snapshot;world:Journey;compact?:boolean;close?:()=>void}){
  const lens=useRef<SVGGElement>(null);
  const player=useRef<SVGGElement>(null),route=useRef<SVGPolylineElement>(null);
  const [filter,search]=useState('');
  const {t,language}=useLandingLanguage();
  const markers=useRef<SVGGElement>(null);
  const floor=mapFloor??state.floor,management=state.management;
  const onFloor=state.floor===floor;
  const lobby=floor===1,internal=Boolean(management&&lobby),rooms=level(floor).kind==='room';
  const lift=b.lift,staff=b.staffLift;
  const bounds:Rect[]=[
    ...lobby?[...fixtures.lobby,...internal?[...rearWalls,...rearFixtures]:[[-2.9,-4.92,15.6,.18] as Rect]]:[],
    ...spinePartitions(floor),
    ...floor===6?[boardroom.bounds,...executiveRooms.map(r=>r.rect),...adminOffice.benches,...adminOffice.stations.flatMap(a=>[a.desk,a.chair])]:[],
    ...floor===5?[...fixtures.roof,b.rooftop.pool]:[],
    ...rooms?hallWalls(floor):[]
  ];
  useEffect(()=>{
    function tick(){
      const {at,look}=world.actor;
      const group=markers.current;
      if(group){
        let index=0;
        const mark=(x:number,z:number,role:string)=>{
          let dot=group.children[index++] as SVGUseElement|undefined;
          if(!dot){
            dot=document.createElementNS('http://www.w3.org/2000/svg','use');
            group.appendChild(dot);
          }
          dot.setAttribute('href','#'+(compact?'mini':'plan')+role);
          dot.setAttribute('transform','translate('+x+' '+z+')');
        };
        if(world.cat.floor===floor)mark(world.cat.x,world.cat.z,'M');
        if(floor===1){
          mark(world.guard.x,world.guard.z,'V');mark(1.24,4.88,'B');
        }
        for(const a of world.mapActors.values())if(a.floor===floor)mark(a.x,a.z,a.role);
        while(group.children.length>index)group.lastChild?.remove();
      }
      const cam=world.watchCamera;
      lens.current?.setAttribute('transform','translate('+cam.x+' '+cam.z+') rotate('+(-cam.look*180/Math.PI)+')');
      player.current?.setAttribute('transform','translate('+at.join(' ')+') rotate('+(-look*180/Math.PI)+')');
      route.current?.setAttribute('points',[at,...world.routeGuide()].map(p=>p.join(',')).join(' '));
    }
    tick();
    const timer=setInterval(tick,100);
    return ()=>clearInterval(timer);
  },[world,onFloor,mapFloor,floor,compact]);
  const arrival=lobby&&onFloor&&state.stage==='arrival';
  const svg=<svg viewBox={lobby?'-22 -25 44 55':floor===5?'-14 -25 28 38':'-14 -25 28 32'} role="img" aria-label={t('Sơ đồ tầng')}>
    <rect x={B.west} y={B.back} width={B.width} height={B.depth} fill="#faf6f0" stroke="#b28b56" strokeWidth=".25"/>
    {floor===5&&<rect x="-12.2" y="5.9" width="24.4" height={terraceFront-5.9} fill="#faf6f0" stroke="#b28b56" strokeWidth=".2"/>}
    {!lobby&&floor!==5&&<rect x="-12.6" y="-20" width={rearBay(floor)[2]} height="9.5" fill="#dec599"/>}
    {<g data-stairwell="">
     <rect x="5.3" y="-19.3" width={stairHole[2]} height={stairHole[3]} fill="#427161" rx=".3"/>
     {Array.from({length:9},(_,n)=><path key={n} stroke="#eee4d2" strokeWidth=".14" d={'M'+(7+n*.4)+' -19v1.7m0 .6v1.7'}/>)}
     <path stroke="white" strokeWidth=".21" fill="none" d="M10 -16H6V-18H10l-.6-.5m.6.5l-.6.5"/>
     {!compact&&<text x="5" y="-13.6" fontSize=".8" fill="#0f172a">Thang bộ</text>}
    </g>}
    {lobby&&<rect x="-12" y="5.8" width="24" height="6.3" fill="#dfded4"/>}
    {lobby&&<g data-promenade="">
      <path d="M-12 28V21Q-12 18.8 -9.5 18.8H9.5Q12 18.8 12 21V28M19.8 15V-4" fill="none" stroke="#807973" strokeWidth="2.3"/>
      <ellipse cx={gardenPool[0]} cy={gardenPool[1]} rx="8" ry="2.76" fill="#82a47e"/>
      <ellipse cx={gardenPool[0]} cy={gardenPool[1]} rx="1.45" ry=".86" fill="#69c6d6"/>
      <rect x="-16.68" y="23.21" width="2.51" height="2.6" fill="#233747"/>
      <path d="M18.7 2H11.7V-8.58H6.45V-9.51" fill="none" stroke="#8b2540" strokeWidth=".86"/>
      {[gardenLawn,...gardenPaths].map(([x,z,w,d],i)=><rect key={i} x={x-w/2} y={z-d/2} width={w} height={d} fill={i?'#faf6f0':'#93b36a'}/>)}
      {[-1,1].map(side=><g key={side}>{shadeTrees.filter(([x,z])=>Math.hypot(side*x-gardenPool[0],z-gardenPool[1])>1.5).map(([x,z,h])=>
        <circle key={x+":"+z} cx={side*x} cy={z} r={h*.28} fill="#27664b"/>)}</g>)}
    </g>}
    {bounds.map(([x,z,w,d],i)=><rect key={i} x={x-w/2} y={z-d/2} width={w} height={d} fill={w>7&&d>4?'#eee3cc':'#ad9470'} stroke="#8c7043" strokeWidth=".06"/>)}
    <defs>{['D','B','M','V'].map((role,i)=><g key={role} id={(compact?'mini':'plan')+role}>
      <circle r={compact?1.05:.68} fill={['#185e62','#ac5d27','#705181','#304771'][i]} stroke="white" strokeWidth=".13"/>
      <text textAnchor="middle" y=".26" fill="white" fontWeight="bold" fontSize=".76">{role}</text>
    </g>)}</defs>
    {lobby&&<>
     <circle cx={gardenPool[0]} cy={gardenPool[1]} r="1.5" fill="#43adc6" stroke="white" strokeWidth=".28"/>
     {[-8.7,-5.6,-2.55].map(x=><rect key={x} x={x-1.24} y={7} width="2.48" height="3.5" rx=".35" fill="#385361"/>)}
     <path d="M-1.6 5.9H1.6 M10.7 1V3" stroke="#cd7943" strokeWidth=".56"/>
    </>}
    {floor===7&&<>
      {[-1,1].map(side=><rect key={side} x={side<0?-11.56:0} y="-7.44" width="11.56" height="13.05" fill="#edd6c9" stroke="#91462e" strokeWidth=".14" rx=".46"/>)}
      {tableSites.map(({x,z},i)=><circle key={i} cx={x} cy={z} r=".57" fill="white"/>)}
    </>}
    {!compact&&<g fontSize={lobby?1.04:.84} fontWeight="bold" textAnchor="middle" fill="#142638" stroke="#fff9ef" strokeWidth=".23" paintOrder="stroke">
      {lobby&&<><text x="2.54" y="-1">Lễ tân</text><text x="0" y="5.6">Sảnh</text><text x="-5.6" y="9.2">Bãi xe</text><text x="-7" y="16.5">Đài phun</text><text x="10.4" y="2">Cổng tiệc</text></>}
      {floor===7&&hallNames.map((name,i)=><text key={name} x={i?5.78:-5.78} y={4.2}>{name}</text>)}
      {floor===6&&<><text x="-3" y="-3">Phòng họp</text><text x={chairOffice[0]} y={chairOffice[1]}>Chủ tịch Aurelia</text></>}
      {floor===5&&<><text x={b.rooftop.tea.zone[0]} y={b.rooftop.tea.zone[1]}>Trà chiều</text><text x="0" y={b.rooftop.pool[1]}>Hồ bơi</text></>}
      {rooms&&<text x="-2" y="-8.75">Hành lang</text>}
    </g>}
    {floor!==5&&<path d={'M-12.8 '+spineZ(floor)+'h25.6'} stroke="#b3985e" opacity=".35" strokeWidth="1.56"/>}
    {facilities.filter(a=>a.floor===floor&&a.floor!==6).map(({name,rect:[x,z,w,d]})=><g key={name}>
      <rect x={x-w/2} y={z-d/2} width={w} height={d} fill="#d5e3df" stroke="#847153" strokeWidth=".11"/>
      {!compact&&<text x={x} y={z} textAnchor="middle" fontSize=".64">{name}</text>}</g>)}
    {doorWaypoints.filter(a=>a.floor===floor).map(({door:[x,z],name})=><path key={name} d={'M'+(x-.52)+' '+z+'h1.04'} stroke="#118779" strokeWidth=".29"/>)}
    {[...publicBaths.filter(a=>a.floor===floor).map(a=>({r:a.rect,label:'WC '+a.name})),
      ...paRooms.filter(r=>r.floor===floor).map(room=>({r:ensuite(room),label:'WC'}))].map(({r:[x,z,w,d],label},i)=>
     <g key={i} data-wc={label}><rect x={x-w/2} y={z-d/2} width={w} height={d} fill="#257172" rx=".18"/>
      <text x={x} y={z+.25} textAnchor="middle" fontSize=".69" fill="#fff">{label}</text></g>)}
    {[lift,staff].map(l=><rect key={l.x} data-anchor={l===staff?'staff':'guest'} x={l.x-l.w/2} y={l.z-l.d/2} width={l.w} height={l.d} rx=".12" fill={l===staff?'#956220':'#245352'}/>)}
    {!compact&&rooms&&roomCenters.filter(r=>r.floor===floor&&/^\d+$/.test(r.name)).map(r=>
      <text key={r.name} textAnchor="middle" fontSize=".87" x={r.center[0]} y={r.center[1]} fill="#0f172a">{r.name}</text>)}
    {internal&&departments.map(o=><g key={o.index} data-office={o.index}>
      <rect x={o.x-o.w/2} y={o.z-o.d/2} width={o.w} height={o.d} fill="none" stroke="#ae925e" strokeWidth=".09"/>
      {!compact&&<text x={o.x} y={o.z} fontSize=".82" textAnchor="middle" stroke="#fff" strokeWidth=".2" paintOrder="stroke">{o.name}</text>}
      <circle cx={o.door[0]} cy={o.door[1]} r=".35" fill="#0f172a"/>
    </g>)}
    <g ref={markers}/>
    {mapFloor===floor&&<g ref={lens}><path d="M0 1.1 L-1.1 -1.5 L0 -1 L1.1 -1.5 Z" fill="#b54e2d"/><circle r=".43" fill="white"/></g>}
    {onFloor&&<><polyline ref={route} fill="none" stroke="#ac6304" strokeLinejoin="round" strokeWidth=".32"/>
    {state.destination&&<circle cx={state.destination[0]} cy={state.destination[1]} r=".45" fill="#a26010"/>}
    <g ref={player}><path d="M0 1.3 L-.8 -.79 L0 -.45 L.8 -.79 Z" stroke="#fff" strokeWidth=".17" fill="#113f56"/></g></>}
  </svg>;
  if(compact)return svg;
  const entries=(onFloor?spots(state):[]).filter(s=>!s.id.startsWith('mg-name')&&!s.id.startsWith('mg-seat')).map(s=>({
    name:t(s.label),go:()=>world.guideTo(s.id)
  }));
  if(!survey&&onFloor&&(management||state.checkedIn)&&!arrival&&!state.suiteId&&!state.observation){
    if(stairIndex(floor)<7)entries.push({name:'Đi bộ lên tầng trên',go:()=>world.climb(true)});
    if(floor!==1)entries.push({name:'Đi bộ xuống tầng dưới',go:()=>world.climb(false)});
  }
  if(!survey&&onFloor&&!state.dayPass&&!state.operations&&(arrival||floor===7))
    entries.push({name:floor===7?'Ra cổng tiệc · T1':'Cổng phụ · Tiệc cưới T3',go:()=>world.weddingPassage()});
  if(arrival&&!state.greeting&&!state.entrance&&!state.panel&&!state.observation)
    entries.push({name:language==='en'?'Garden promenade':'Lối dạo sân vườn',go:()=>world.visitGarden()});
  if(onFloor&&internal&&state.stage!=='arrival')for(const d of departments)entries.push({name:d.name,go:()=>world.walk(d.approach as XY)});
  if(state.stage!=='arrival'&&!state.operations&&!state.water&&!state.panel){
    const trip=(targetFloor:Snapshot['floor'],id:Target,label:string)=>{
      if(state.floor!==targetFloor)entries.push({name:'→ '+physicalFloor[targetFloor]+' · '+label,go:()=>world.planTrip(targetFloor,id)});
    };
    trip(1,management?'mg-lobby':'desk','Quầy lễ tân');
    if(management)trip(6,'mg-entry','Phòng họp');
    if(management||state.checkedIn||state.dayPass)trip(5,management?'mg-pool':state.poolClosed||state.dayPass?.service==='tea'?'tea-host':'ladder','Sân thượng');
    if(state.assigned&&state.keycard)trip(state.assigned,'locker','Phòng của tôi');
  }
  return <section className="ma-map">
    <strong>{physicalFloor[floor]} · {t(level(floor).name)}</strong>
    {svg}
    <small>B · Bellboy　D · Buồng phòng　V · Bảo vệ　M · Điệu</small>
    {!survey&&<>
    <input type="search" placeholder="Tìm điểm đến" aria-label="Tìm điểm đến" value={filter} onChange={e=>search(e.target.value)}/>
    <div>{entries.filter(d=>d.name.toLocaleLowerCase().includes(filter.toLocaleLowerCase())).map(d=>
      <button type="button" key={d.name} onClick={()=>{close?.();d.go()}}>{d.name}</button>)}</div>
    {internal&&state.stage==='lobby'&&<button type="button" disabled={world.delivery?.active}
      onClick={()=>{close?.();world.receiveDelivery();}}>{world.delivery?.active?'Đang tiếp nhận hàng':'Theo dõi chuyến giao hàng'}</button>}
    <button type="button" onClick={()=>{world.stopTrip();close?.()}}>Dừng dẫn đường</button></>}
  </section>;
}
