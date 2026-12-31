import {hallNames} from '../../estate';
import {NavigationMap} from '../../NavigationMap';

import {useEffect,useState} from 'react';

import type {Journey,Snapshot,View} from '../../journey';
import {physicalFloor} from '../../building';
import {staffDestinations} from '../../executiveLayout';
import {offices} from '../../pa01';
import {resolveView} from '../../OperationsScene';
import {WorkReport,History,statusText} from './WorkReport';
import {employee,hhmm,ratio,stageAt,workforce,place} from './officeWork';
import {person} from './staffDirectory';
import {posts} from './servicePosts';
import {nameOf,type Workspace} from './workspace';
import { useLandingLanguage } from '../../../../i18n/LandingLanguageContext';
type Props={setSeason:(s:Journey['season'])=>void;world:Journey;state:Snapshot;board:Workspace;focusCanvas:()=>void;disabled:boolean};
export function Observation({world,state,board,focusCanvas,disabled}:Props){
  const [panel,open]=useState(''),[notice,warn]=useState('');
  const [filter,choose]=useState('');
  const w=board.data.shift.work,v=state.observation;
  const {t,language}=useLandingLanguage();
  const en=language==='en';
  function toggle(){
    if(!v&&(disabled||board.call?.state==='active')){warn('Kết thúc thao tác hiện tại để quan sát.');return;}
    if(!world.observe(v?undefined:world.localView())){warn('Đợi qua cửa hoặc ra khỏi cabin.');return;}
    open('');warn('');focusCanvas();
  }
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(disabled||e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target instanceof HTMLElement&&
          e.target.closest('input,select,textarea,[contenteditable=true],[role=dialog]'))return;
      if(e.key.toLowerCase()!=='g'&&!(v&&e.key==='Escape'))return;
      e.preventDefault();e.stopPropagation();
      if(e.key==='Escape'&&panel)open('');else toggle();
    };
    document.addEventListener('keydown',key,true);
    return()=>document.removeEventListener('keydown',key,true);
  });
  if(!v)return <div><button className="oa-open" data-observe title={en?'Free observation · G':'Góc nhìn Thượng đế · G'} onClick={toggle}>{en?'Free view':'Quan sát tự do'}</button>{notice&&<small role="status">{notice}</small>}</div>;
  const {floor,room,trip,point,id,task,post}=resolveView(w,v);
  const checks=w?.posts?.filter(row=>Math.floor(row.start/1440)===Math.floor(board.data.minute/1440))??[];
  const check=checks.find(row=>row.actor===id);
  const actor=id?employee(id):undefined;
  const all=w?.tasks??[],jobs=all.filter(j=>!j.delivered||board.data.minute-j.delivered<1440);
  const list=jobs.filter(j=>!filter||filter===j.status||filter==='late'&&!j.delivered&&j.due<board.data.minute);
  const current=task??jobs.find(j=>j.assignee===id&&!j.delivered)??jobs.find(j=>j.assignee===id);
  const trips=w?.trips.filter(a=>board.data.minute-a.began<=1440)??[];
  const watch=(choice:View)=>{open('');world.observe({labels:v.labels,...choice});};
  const here=room===undefined?null:offices[room],now=board.data.minute;
  const next=trips.find(a=>!a.finished)??list.find(a=>a.status==='consult')??list.find(a=>!a.delivered);
  // Only show dialogue recorded by the active workflow. Do not overlay faces on wide shots.
  const live=jobs.map(j=>j.history.at(-1)).filter(line=>{
    if(!line||now-line.at>2||w?.absent.includes(line.who))return false;
    const p=employee(line.who);
    return p&&offices[p.room].floor===floor&&(room===undefined||p.room===room);
  }).sort((a,b)=>b!.at-a!.at)[0];
  const postLine=checks.flatMap(row=>row.history.filter(line=>now-line.at<=2&&
    posts.some(p=>p.floor===floor&&p.id===line.from&&(!id||p.id===id)))).sort((a,b)=>b.at-a.at)[0];
  const line=live&&(!postLine||postLine.at<live.at)?{id:live.who,at:live.at,body:live.text,name:employee(live.who)?.name}:
    postLine?{id:postLine.from,at:postLine.at,body:postLine.note,name:person(postLine.from)?.name}:undefined;
  return <>
    {line&&!panel&&!disabled&&v.labels!==false&&(!id&&room===undefined||v.close&&line.id===id)&&
      <button type="button" className="oa-live" onClick={()=>watch({floor,person:line.id})}>
        <b>{hhmm(line.at)} · {line.name} ↗</b><span>{line.body}</span>
      </button>}
    <div className="oa-floors">
      <b>Flycam</b>

      <button data-active-team aria-expanded={panel==='active'} onClick={()=>open(panel==='active'?'':'active')}>
        {en?'Active staff':'Nhân viên đang hoạt động'}
      </button>
      {panel==='active'&&<aside className="ma-active-team">
        <strong>{en?'Operations · Rules':'Điều phối · Thuật toán'}</strong>
        {list.filter(j=>j.status!=='done'&&!w?.absent.includes(j.assignee)
          &&(room===undefined||room===employee(j.assignee)?.room)).map(j=>{
          const person=employee(j.assignee);
          const onBreak=now%1440>=720&&now%1440<810;
          return <button key={j.id} data-job-id={j.id} onClick={()=>watch({floor,job:j.id})}>
            <b>{person?.name??j.assignee} · {onBreak?(en?'Lunch':'Nghỉ trưa'):en?j.status:statusText[j.status]}</b>
            <span>{j.title}</span>
            <small>{j.reason||j.history.at(-1)?.text} · {j.source}</small>
          </button>;
        })}
        {trips.filter(a=>!a.finished).map(a=><button key={a.id} onClick={()=>watch({floor,job:a.id})}>
          <b>{person(a.actor)?.name??a.actor}</b><span>{a.title} · {a.reason||place(a).label}</span></button>)}
        {!list.some(j=>j.status!=='done')&&!trips.some(a=>!a.finished)&&<span>{en?'No active work':'Chưa có việc đang xử lý'}</span>}
      </aside>}
      
      <button className="oa-open" data-return onClick={toggle}>{t('Trở về Giám đốc')}</button>
      <button onClick={()=>watch(world.localView())}>{en?'GM position':'Vị trí GM'}</button>
      <button aria-pressed={!!v.top} onClick={()=>watch({...v,top:!v.top,close:false})}>{en?'Top view':'Nhìn từ trên'}</button>
      {actor&&<button aria-pressed={!!v.close} onClick={()=>watch({...v,close:!v.close,top:false})}>{en?'Close-up':'Cận cảnh'}</button>}
      <button data-watch-map aria-expanded={panel==='map'} onClick={()=>open(panel==='map'?'':'map')}>{t('Sơ đồ')}</button>
      <button onClick={()=>watch({...v,revision:(v.revision??0)+1})}>{t('Vừa khung')}</button>
      <button aria-pressed={v.labels!==false} onClick={()=>watch({...v,labels:v.labels===false})}>{t('Nhãn')}</button>
    </div>
    <div className="oa-options">
      <select aria-label="Phòng ban" value={v.hall!==undefined?'hall'+v.hall:room??''} onChange={e=>{
          const value=e.target.value;
          watch(value.startsWith('hall')?{floor:7,hall:value==='hall0'?0:1}:{floor,room:value?Number(value):undefined});
        }}>
        <option value="">{t('Phòng ban')}</option>
        {hallNames.map((name,i)=><option key={name} value={'hall'+i}>T3 · Lễ đường {name}</option>)}{offices.map(o=><option key={o.index} value={o.index}>{o.name}</option>)}
      </select>
      <select aria-label="Theo người" value={v.person??''} onChange={e=>watch({floor,person:e.target.value})}>
        <option value="">{t('Theo người')}</option>
        {v.station&&<option value={v.person}>{v.station.label}</option>}
        {Array.from(new Set([...trips.map(a=>a.actor),...checks.map(a=>a.actor)])).map(k=><option key={k} value={k}>{person(k)?.name} · {posts.find(p=>p.id===k)?.area??'hiện trường'}</option>)}
        {workforce.map(p=><option key={p.id} value={p.id}>{p.name} · {offices[p.room].name}</option>)}
      </select>
      <select aria-label="Theo việc" value={v.job??''} onChange={e=>watch({floor,job:e.target.value})}>
        <option value="">{t('Theo việc')}</option>
        {trips.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}
        {Array.from(new Set(trips.map(a=>a.caseId))).map(k=><option key={k} value={k}>Bàn giao · {k}</option>)}
        {list.map(j=><option key={j.id} value={j.id}>{j.title} · {employee(j.assignee)?.first}</option>)}
      </select>
      <select aria-label="Lọc việc" value={filter} onChange={e=>choose(e.target.value)}>
        <option value="">Tình trạng</option><option value="late">Quá hạn</option>
        {Object.entries(statusText).map(([k,l])=><option key={k} value={k}>{l}</option>)}
      </select>
      <button disabled={!next} onClick={()=>next&&watch({floor,job:'caseId' in next?next.caseId:next.id})}>{t('Đến nơi đang có việc')}</button>
      <button onClick={()=>open(panel==='events'?'':'events')}>{t('Xem hoạt động Agent')}</button>
      <button onClick={()=>open(panel==='report'?'':'report')}>{t('Báo cáo 17:00')}</button>
    </div>
    <div className="oa-status" role="status"><button className="oa-plan" aria-label="Mở bản đồ" onClick={()=>open(panel==='map'?'':'map')}><NavigationMap state={state} world={world} mapFloor={floor||state.floor} compact/></button><b>{floor===5?'RF':floor?'T'+physicalFloor[floor]:'Aurelia Grand Saigon'} · {stageAt(now)} · {here?.name??(floor?'Tầng '+physicalFloor[floor]:'Toàn khách sạn')}</b>
      {trip&&point?<span>{nameOf(trip.actor)} · {trip.title} · {point.label} {trip.waiting?'· Chờ '+trip.waiting+' phút':''}</span>:
        v.station?<span>{v.station.label}</span>:
        post?<span>{person(post.id)?.name} · {post.area} · {now%1440>=post.end?'Hết ca · ':''}{check?.summary}</span>:
        actor?<span>{actor.name} · {actor.skill}{current&&' · '+ratio(current)+'% · '+(current.reason||current.next)}</span>:
        <span>{list.filter(j=>!j.delivered&&(!here||employee(j.owner)?.room===here.index)).length} việc mở · {trips.filter(a=>!a.finished).length} lượt phục vụ đang xử lý</span>}
      {current&&<button data-current-work={current.id} onClick={()=>open('events')}>Hồ sơ · {current.id} · {current.reason||current.next}</button>}
      <small>GM · T{physicalFloor[state.floor]} ({world.actor.at.map(a=>a.toFixed(1)).join(', ')}) · {Math.round((180-world.actor.look*180/Math.PI+360)%360)}° · ↑ Bắc · Quy tắc</small>
    </div>
    {panel&&panel!=='active'&&<section className="oa-sheet" aria-label="Chi tiết vận hành">
      <button className="oa-close" onClick={()=>open('')}>{t('Đóng')}</button>
      {panel==='map'?<>
        <NavigationMap state={state} world={world} mapFloor={floor||state.floor} survey/>
        <h3>Vị trí nhân viên · {stageAt(now)}</h3>
        {staffDestinations.map(f=>{
          const onFloor=jobs.filter(j=>offices[employee(j.owner)!.room].floor===f&&!j.delivered);
          const pending=onFloor.filter(j=>j.reason||j.status==='waiting').length;
          return <div key={f} className="oa-map-row">
            <strong>{f===5?'RF':'T'+physicalFloor[f]} · {onFloor.length-pending} đang làm · {pending} chờ</strong>
            {offices.filter(o=>o.floor===f).map(o=><article key={o.index}>
              <button onClick={()=>watch({floor:f,room:o.index})}>{o.name}</button>
              {workforce.filter(p=>p.room===o.index).map(p=><button key={p.id} title={p.name+' · '+p.skill} onClick={()=>watch({floor:f,person:p.id})}>
                <span aria-hidden="true">{w?.absent.includes(p.id)||now%1440<540||now%1440>=1020||now%1440>=720&&now%1440<810?'○':'●'}</span> {p.first}
              </button>)}
            </article>)}
            {trips.filter(q=>!q.finished&&place(q).floor===f).map(q=><button key={q.id} onClick={()=>watch({floor:f,job:q.id})}>● {nameOf(q.actor)} · {place(q).label}</button>)}
            {posts.filter(p=>p.floor===f&&now%1440>=p.begin&&now%1440<p.end).map(p=><button key={p.id} onClick={()=>watch({floor:f,person:p.id})}>● {nameOf(p.id)} · {p.area}</button>)}
          </div>;
        })}
      </>:panel==='report'?<WorkReport board={board}/>:<>
        <h3>Sổ vận hành · Quy tắc</h3>
        {trip&&<p>{trip.caseId} · {trip.title} · {point?.label}</p>}
        {current&&<History task={current}/>}
        {checks.filter(a=>!id||a.actor===id).map(a=><details key={a.id}><summary>{nameOf(a.actor)} · {a.summary}</summary>
          {a.history.map((e,i)=><p key={i}>{hhmm(e.at)} · {nameOf(e.from)} → {nameOf(e.to)} · {e.note}</p>)}
        </details>)}
        {board.data.shift.journal.filter(a=>!trip||a.caseId===trip.caseId).slice(-24).reverse().map(e=><p key={e.id}>{hhmm(e.at)} · {nameOf(e.actor)} → {nameOf(e.to)} · {e.note}</p>)}
        {list.filter(j=>room===undefined||employee(j.owner)?.room===room).map(j=><details key={j.id}><summary>{j.title} · {employee(j.assignee)?.name} · {ratio(j)}%</summary><History task={j}/></details>)}
      </>}
    </section>}
  </>;
}
