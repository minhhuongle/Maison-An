import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ClipboardList, Map as MapIcon, Smartphone, X } from 'lucide-react';
import { useLandingLanguage } from '../../../../i18n/LandingLanguageContext';
import type { Journey, Snapshot } from '../../journey';
import { executiveFloor } from '../../building';
import { boardroom, executiveRooms } from '../../executiveLayout';
import type { Lighting } from '../../showcaseState';
import { shotNames } from '../executiveCamera';
import { agent, registry, teams } from './registry';
import { breakEvenNights, capacity, forecast, revenueDefaults, type RevenueInputs } from './revenue';
import { say, scenarios, type AgentId, type Copy } from './scenarios';
import { clearSimulation, loadSimulation, saveSimulation, Simulation, SimulationError, type SimEvent } from './session';
import { presentReport, questionAgent } from './briefing';
import '../management.css';
import './simulation.css';

const issues:Record<string,Copy>={
  option:['Giả định đã thay đổi. Hãy duyệt lại phương án trước khi triển khai.','Assumptions changed. Approve the revised plan before continuing.'],
  phase:['Tác vụ này cần đúng giai đoạn cuộc họp.','This action requires the appropriate meeting stage.'],
  budget:['Vượt ngân sách còn lại.','The proposal exceeds the remaining budget.'],
  capacity:['Chỗ hoặc ca không đủ. Hãy sửa phương án.','Capacity or staffing is insufficient. Revise the proposal.'],
  lifeguard:['Thiếu ca cứu hộ hợp lệ. Có thể sửa thành gói chỉ gồm trà chiều.','No qualified lifeguard shift. Revise to a tea-only package.'],
  reason:['Nhập lý do quyết định.','Enter the decision rationale.'],
  report:['Cần ít nhất một báo cáo chuyên môn.','Collect at least one specialist report.'],
  inputs:['Điền đủ giả định hợp lệ. Kiểm tra quỹ phòng, hạn mức và giá.','Complete valid assumptions. Check room inventory, limits and prices.'],
};
const details:Partial<Record<keyof RevenueInputs,Copy>>={
  rooms:['Phòng khả dụng mỗi đêm','Available rooms per night'],base:['Phòng cơ sở mỗi đêm','Baseline rooms per night'],
  rate:['Giá phòng (triệu ₫)','Room rate (VND m)'],roomCost:['Biến phí phòng (triệu ₫)','Room variable cost (VND m)'],
  discount:['Tỷ lệ giảm (0–1)','Discount ratio (0–1)'],discountDays:['Số ngày giảm','Discount days'],
  promoRooms:['Phòng bán được khi giảm','Discounted room sales per night'],bundles:['Gói đôi/ngày','Two-person bundles/day'],
  bundleRate:['Giá gói (triệu ₫)','Package rate (VND m)'],serviceCost:['Biến phí dịch vụ/gói','Service cost/package'],
  bundleSpend:['Chi phí chiến dịch gói','Package campaign spend'],tea:['Suất trà','Tea covers'],outsideTea:['Suất trà khách ngoài','Day-guest tea covers'],
  pool:['Chỗ hồ bơi','Pool spaces'],outsidePool:['Chỗ bơi khách ngoài','Day-guest pool spaces'],shifts:['Gói phục vụ được theo ca','Bundles supportable by shifts'],
  marketingRooms:['Phòng tăng nhờ quảng bá','Rooms gained through advertising'],marketingSpend:['Ngân sách quảng bá','Advertising budget'],
  overlap:['Lượt trùng với gói','Overlap with package guests'],
};
const phases:Record<string,Copy>={detected:['Phát hiện','Detected'],invited:['Đã mời','Invited'],arriving:['Nhân sự đến họp','Attendees arriving'],
  reporting:['Đang thảo luận','Discussing'],waiting:['Chờ GM','Awaiting GM'],running:['Đang triển khai','In progress'],review:['Rà soát','Review'],
  closed:['Đã đóng','Closed'],paused:['Tạm dừng','Paused'],cancelled:['Đã hủy','Cancelled']};
const tabs={cases:['Kịch bản','Scenarios'],people:['Danh bạ','Directory'],chat:['Trao đổi','Conversation'],meeting:['Lịch họp','Meeting'],
  tasks:['Nhiệm vụ','Assignments'],report:['Biên bản','Minutes'],settings:['Kết nối','Connection']} as const;
type Tab=keyof typeof tabs;
const requestLabels:Record<string,Copy>={report:['Yêu cầu báo cáo','Request a report'],evidence:['Kiểm tra nguồn','Check the evidence'],risk:['Nêu rủi ro','Describe the risks'],
  forecast:['So sánh phương án','Compare scenarios']};
const modelBase='http://127.0.0.1:4788';
const cadence=['morning','day','afternoon','sunset','evening','night'] as const;

export default function SimulationPanel({state,world,focusCanvas,setPreset,hidden}:{
  state:Snapshot;world:Journey;focusCanvas:()=>void;setPreset:(value:Lighting)=>void;hidden:boolean;
}) {
  const {language}=useLandingLanguage(),lang=language==='en'?'en':'vi';
  const t=(vi:string,en:string)=>say([vi,en],lang), copy=(value:Copy)=>say(value,lang);
  const [sim,setSim]=useState(()=>loadSimulation()??Simulation.start('SC01'));
  const [revision,paint]=useState(0), [tab,setTab]=useState<Tab>('cases'), [contact,setContact]=useState<AgentId>('A67');
  const [group,setGroup]=useState(-1),[filter,setFilter]=useState(''),[question,setQuestion]=useState(''),[intent,setIntent]=useState('report');
  const [invitees,setInvitees]=useState<AgentId[]>(()=>sim.active.filter(id=>!['A02','A68'].includes(id)));
  const [meetingTime,setMeetingTime]=useState('08:15'),[reason,setReason]=useState(''),[error,setError]=useState('');
  const [draft,setDraft]=useState<RevenueInputs>(()=>({...sim.state.draft})),[option,setOption]=useState(sim.state.choice);
  const [current,setCurrent]=useState<string>(),[speaker,setSpeaker]=useState<string>(),[voice,setVoice]=useState(false);
  const [connection,setConnection]=useState<'static'|'testing'|'connected'|'offline'>('static');
  const [busy,setBusy]=useState(0),[playing,setPlaying]=useState(false),[deletePrompt,setDeletePrompt]=useState(false);
  const [moves,setMoves]=useState(0), [screen,setScreen]=useState<'brief'|'finance'|'capacity'|'service'>('brief');
  const modalHeading=useRef<HTMLHeadingElement>(null), speakerTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const active=useRef(sim), request=useRef(new AbortController()), remaining=useRef(Promise.resolve());
  const surface=state.surface, s=sim.state, selected=agent(contact)!;
  const canConnect=import.meta.env.DEV && import.meta.env.MODE!=='showcase'&&['127.0.0.1','localhost'].includes(window.location.hostname);
  const fmt=(value:number)=>new Intl.NumberFormat(lang==='vi'?'vi-VN':'en-GB',{maximumFractionDigits:2}).format(value);
  const apply=(action:()=>void)=>{
    try {action();setError('');saveSimulation(sim);paint(n=>n+1);}catch(failure){
      setError(failure instanceof SimulationError && issues[failure.code]?copy(issues[failure.code]):t('Thao tác chưa phù hợp với phiên hiện tại.','This action is unavailable in the current session.'));
    }
  };
  const close=()=>{world.setManagementSurface();focusCanvas();};
  function replace(id:string,erase=false) {
    if(erase) clearSimulation();
    request.current.abort();request.current=new AbortController();remaining.current=Promise.resolve();setBusy(0);
    if(speakerTimer.current)clearTimeout(speakerTimer.current);
    if(typeof speechSynthesis!=='undefined') speechSynthesis.cancel();
    const next=Simulation.start(id,s.seed);
    active.current=next;setSim(next);setInvitees(next.active.filter(role=>!['A02','A68'].includes(role)));
    setOption(next.state.choice);setDraft({...next.state.draft});setSpeaker(undefined);setCurrent(undefined);
    setError('');setReason('');setScreen('brief');setDeletePrompt(false);setTab('cases');
    if(!erase) saveSimulation(next);
  }
  useEffect(()=>{
    if(request.current.signal.aborted)request.current=new AbortController();
    return()=>{request.current.abort();if(speakerTimer.current)clearTimeout(speakerTimer.current);if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel();};
  },[]);
  useEffect(()=>{if(surface)modalHeading.current?.focus({preventScroll:true});},[surface]);
  const roster=s.seats.join(','), noShows=s.late.join(',');
  useEffect(()=>{world.setExecutiveRoster(roster?roster.split(','):[],noShows?noShows.split(','):[]);},[world,roster,noShows,sim]);
  const phasesWithMeeting=['arriving','reporting','waiting','paused'];
  const meetingOn=phasesWithMeeting.includes(s.phase)&&s.notices.length>0;
  const traffic=s.days.length?Math.min(4,Math.max(1,Math.round((s.days.at(-1)?.workload??0)/24))):0;
  useEffect(()=>{
    world.setManagementScene(meetingOn?'prepare':s.approvals.length?'depart':undefined,speaker,traffic,s.phase==='reporting'||s.phase==='waiting');
  },[world,meetingOn,s.approvals.length,s.phase,speaker,traffic]);
  useEffect(()=>{
    const id=setInterval(()=>{
      if(!['arriving','reporting','waiting'].includes(sim.state.phase)||state.floor!==executiveFloor)return;
      let changed=false;
      for(const person of world.executiveReady){
        if(!sim.state.checkedIn.includes(person as AgentId)&&!sim.state.late.includes(person as AgentId)){
          sim.arrive(person as AgentId);changed=true;
        }
      }
      if(state.managementDoor&&world.seconds-world.executiveSeatingAt>54)for(const person of sim.state.seats) {
        if(!sim.state.checkedIn.includes(person)){sim.arrive(person,true);changed=true;}
      }
      if(changed){saveSimulation(sim);paint(n=>n+1);}
    },550);
    return()=>clearInterval(id);
  },[sim,state.floor,state.managementDoor,world]);
  useEffect(()=>{
    setPreset(s.day?cadence[Math.min(cadence.length-1,Math.floor(s.day/3))]:s.minute<600?'morning':'day');
  },[s.day,s.minute,setPreset]);
  const reportEvent=sim.event(s.phase==='closed'?s.reports.A72:current)??sim.event(s.reports.A67);
  const screenReport=screen==='finance'?sim.event(s.reports.A07):screen==='capacity'?sim.event(s.reports.A65):screen==='service'?sim.event(s.reports.A43):reportEvent;
  const slide=useMemo(()=>presentReport(sim,lang,screenReport),[sim,lang,screenReport,revision]);
  useEffect(()=>{world.setExecutiveBoard(slide);},[world,slide]);
  useEffect(()=>{
    if(!playing||state.cinematicShot===undefined||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const timer=setTimeout(()=>{if(state.cinematicShot===7){world.present();setPlaying(false);}else world.present(state.cinematicShot!+1);},4800);
    return()=>clearTimeout(timer);
  },[world,state.cinematicShot,playing]);

  function listen(event:SimEvent) {
    setCurrent(event.eventId);setSpeaker(event.from);setScreen('brief');
    if(speakerTimer.current)clearTimeout(speakerTimer.current);
    speakerTimer.current=setTimeout(()=>setSpeaker(undefined),7000);
    const report=event.payload.report;
    if(!voice||!report||typeof speechSynthesis==='undefined')return;
    const vocal=speechSynthesis.getVoices().find(item=>item.localService&&item.lang.toLowerCase().startsWith(lang));
    if(!vocal)return;
    speechSynthesis.cancel();
    const message=new SpeechSynthesisUtterance(copy(report.speech));message.voice=vocal;speechSynthesis.speak(message);
  }
  function enqueue(events:SimEvent[], prompt:string) {
    if(!canConnect||connection!=='connected')return;
    const queued=events.filter(e=>agent(e.from)?.model&&e.type==='report'&&!sim.event(e.eventId+'.voice'));
    if(!queued.length)return;
    setBusy(n=>n+queued.length);
    const signal=request.current.signal;
    remaining.current=remaining.current.then(async()=>{
      for(const event of queued){
        if(signal.aborted||active.current!==sim)return;
        let reply:string|undefined, disconnected=true;
        try {
          const response=await fetch(modelBase+'/perspective',{method:'POST',headers:{'Content-Type':'application/json'},
            signal:AbortSignal.any([signal,AbortSignal.timeout(68_000)]),body:JSON.stringify({
              agentId:event.from,language:lang,question:prompt.slice(0,210),evidence:[copy(event.payload.report!.speech),event.payload.report!.value,copy(event.payload.report!.unit)].join(' ').slice(0,680),
              summary:[copy(sim.scenario.issue),copy(sim.option.name),s.round,s.day,s.responses].join(' · ').slice(0,320),
            })});
          disconnected=response.status>=500;
          if(response.ok){const output=await response.json();if(output.agentId===event.from&&typeof output.perspective==='string')reply=output.perspective;}
        }catch{/* the rule assessment stays available */}
        if(signal.aborted||active.current!==sim)return;
        if(disconnected)setConnection('offline');
        apply(()=>sim.addPerspective(event.eventId,reply));
        setBusy(n=>Math.max(0,n-1));
        if(disconnected) {
          const tail=queued.slice(queued.indexOf(event)+1);
          apply(()=>tail.forEach(row=>sim.addPerspective(row.eventId,undefined)));
          setBusy(n=>Math.max(0,n-tail.length));return;
        }
      }
    });
  }
  async function connect() {
    if(!canConnect)return;
    const signal=request.current.signal;
    setConnection('testing');
    try {
      const result=await fetch(modelBase+'/health',{signal:AbortSignal.any([signal,AbortSignal.timeout(2800)])});
      const value=await result.json();
      if(!signal.aborted)setConnection(value.ready?'connected':'offline');
    }catch{if(!signal.aborted)setConnection('offline');}
  }
  function ask(target=contact,action=intent,text='') {
    apply(()=>{
      const output=sim.ask(target,action);
      listen(output);enqueue([output],text||copy(requestLabels[action]??['Đánh giá đề xuất','Assess the proposal']));
    });
  }
  function explore(input:string) {
    const text=input.trim().toLowerCase();
    if(!text)return;
    const to=questionAgent(text,contact);
    setContact(to);setQuestion('');
    apply(()=>{
      if(s.scenarioId==='SC01' && ['reporting','waiting','review'].includes(s.phase)){
        let change:Partial<RevenueInputs>|undefined;
        const bundles=text.match(/(\d+)\s*(?:gói|bundle)/);
        if(bundles) change={bundles:Math.min(40,+bundles[1])};
        if(/cuối tuần|weekend/.test(text))change={...change,discountDays:10};
        if(/thiếu cứu hộ|no lifeguard|missing lifeguard/.test(text))change={...change,lifeguard:false};
        if(change){
          const plan=change.discountDays?'discount':change.bundles!==undefined?'bundle':s.choice;
          sim.choose(plan,change);setOption(plan);setDraft({...s.draft});
        }
      }
      const output=sim.ask(to,'forecast');listen(output);enqueue([output],text);
    });
  }
  function send(event:FormEvent) {event.preventDefault();explore(question);}
  function invite(event:FormEvent) {
    event.preventDefault();
    const [hour,minute]=meetingTime.split(':').map(Number);
    apply(()=>{sim.invite(invitees,hour*60+minute);setCurrent(s.reports.A67);setTab('meeting');});
  }
  function nextPhysical() {
    const id=state.staffPhase==='OPEN'?state.stage==='cabin'?'staff-floor':'staff-board':
      state.floor===executiveFloor ? !state.managementDoor?'mg-entry':!state.executiveSeated?'mg-room':undefined :
      state.floor===1&&state.stage==='lobby'&&state.staffPhase==='IDLE'?'staff-reader':undefined;
    return id;
  }
  const guide=nextPhysical();
  const guideNames={ 'staff-reader':['Quẹt thẻ','Swipe card'],'staff-floor':['Chọn tầng','Select floor'],
    'staff-board':['Vào cabin','Board lift'],'mg-entry':['Mở phòng họp','Open boardroom'],'mg-room':['Ghế chủ tọa','GM chair']} satisfies Record<string,Copy>;
  const formattedClock=String(Math.floor(s.minute/60)).padStart(2,'0')+':'+String(s.minute%60).padStart(2,'0');
  const shown=registry.filter(role=>(group===-1||group===role.block)&&
    (role.id+' '+role.name.join(' ')+' '+role.department.join(' ')).toLowerCase().includes(filter.toLowerCase()));
  const selectedScenario=sim.scenario;
  const decisionReady=['reporting','waiting','review'].includes(s.phase);
  const canInvite=['detected','invited','arriving','reporting','waiting','review'].includes(s.phase);
  const report=sim.report(lang);
  function reportCard(entry?:SimEvent) {
    const item=entry?.payload.report;
    if(!item||!entry)return <p>{t('Chọn một báo cáo hoặc hỏi Lumi.','Select a report or ask Lumi.')}</p>;
    const model=sim.event(entry.eventId+'.voice');
    return <article className="mg72-card" data-sim-report={item.id}>
      <strong>{item.id} · {copy(agent(item.id)!.name)}</strong><p>{copy(item.speech)}</p>
      {item.value!==null&&<p className="mg72-metric">{fmt(item.value)} {copy(item.unit)}</p>}
      <p>{copy(item.assumptions)} · {copy(item.risk)}</p><small>{copy(item.next)}</small>
      {model?.payload.opinion&&<p className="mg72-model">{model.payload.opinion}</p>}
      {model&&<small>{model.source==='model'?'Qwen3 4B':t('Đang dùng phản hồi theo vai trò','Role-based fallback')}</small>}
      <details><summary>{t('Căn cứ và người nhận','Evidence and recipients')}</summary>
        <p>{entry.evidenceIds.length} {t('mục căn cứ','evidence items')} · {t('Đã gửi','Delivered to')} {entry.to}</p>
        <ul>{entry.evidenceIds.map(id=><li key={id}>{id.startsWith('facts:')?id.split(':').at(-1):sim.event(id)?.from+' · '+(sim.event(id)?.payload.report?copy(sim.event(id)!.payload.report!.recommendation):t('Sự kiện phiên','Session event'))}</li>)}</ul>
      </details>
    </article>;
  }
  function invitation() {
    return <section className="mg-stack">
      {canInvite&&<form className="mg-stack" onSubmit={invite}>
        <label>{t('Giờ họp · Boardroom tầng 2','Meeting time · Level 2 boardroom')}<input type="time" value={meetingTime} onChange={e=>setMeetingTime(e.target.value)}/></label>
        <details><summary>{t('Mời từng bộ phận','Invite departments')} · {invitees.length}</summary>
          <div className="mg72-checks">{sim.active.filter(id=>!['A02','A68'].includes(id)).map(id=><label key={id}>
            <input type="checkbox" checked={invitees.includes(id)} onChange={e=>setInvitees(current=>e.target.checked?[...current,id]:current.filter(person=>person!==id))}/>
            {id} · {copy(agent(id)!.name)}</label>)}</div>
        </details>
        <button type="submit" data-sim-action="invite">{t('Gửi lời mời','Send invitations')}</button>
      </form>}
      {s.notices.length>0&&<ul className="mg72-lines">{s.notices.map(id=><li key={id}>
        <span>{id} · {copy(agent(id)!.name)}</span>
        <small>{s.checkedIn.includes(id)?t('Đã đến / từ xa','Present / remote'):s.late.includes(id)?t('Báo trễ','Late'):s.seats.includes(id)?t('Đã xác nhận','Confirmed'):t('Báo cáo từ xa','Remote report')}</small>
        {s.late.includes(id)&&<button type="button" onClick={()=>apply(()=>sim.remind(id))}>{t('Nhắc','Remind')}</button>}
      </li>)}</ul>}
    </section>;
  }
  function actions() {
    const target=s.scenarioId==='SC01', limits=capacity(draft,option==='tea');
    return <section className="mg-stack">
      {decisionReady&&<>
        <p>{copy(selectedScenario.metric)} · {fmt(selectedScenario.value)} → {fmt(selectedScenario.goal)} · {t('Ngân sách','Budget')} {fmt(selectedScenario.budget)} {t('triệu ₫','VND m')}</p>
        {target&&<label>{t('Tiêu chí xếp hạng của A06','A06 ranking criterion')}<select value={s.criterion??'contribution'} onChange={e=>apply(()=>{
          const metric=e.target.value;
          if(metric==='contribution'||metric==='revenue'||metric==='csat'){s.criterion=metric;listen(sim.ask('A06','forecast'));}
        })}><option value="contribution">{t('Lãi góp','Contribution')}</option><option value="revenue">{t('Doanh thu','Revenue')}</option><option value="csat">CSAT</option></select></label>}
        <label>{t('Phương án','Proposal')}<select data-sim-choice value={option} onChange={e=>setOption(e.target.value)}>
          {selectedScenario.options.map(item=><option key={item.id} value={item.id}>{copy(item.name)}{!target?' · '+fmt(item.cost)+' '+t('triệu ₫','VND m'):''}</option>)}
        </select></label>
        {target&&<details><summary>{t('Giả định kỳ tới và giới hạn','Next-period assumptions and limits')}</summary>
          <p>{t('Kỳ 14 ngày. Đặt mới một đêm, không hủy, thuế hay hoa hồng. Lãi góp tính sau chi phí chiến dịch, trước định phí.','14 days. New bookings stay one night; no cancellations, tax or commission. Contribution includes campaign spend and excludes fixed overhead.')}</p>
          <div className="mg-budget">{(Object.keys(details) as (keyof RevenueInputs)[]).map(key=><label key={key}>{copy(details[key]!)}
            <input type="number" step={['discount','rate','roomCost','bundleRate','serviceCost'].includes(key)?.01:1} min={0}
              value={String(draft[key])} onChange={event=>setDraft(current=>({...current,[key]:event.target.valueAsNumber}))}/>
          </label>)}</div>
          <label className="mg72-toggle"><input type="checkbox" checked={draft.lifeguard} onChange={e=>setDraft(value=>({...value,lifeguard:e.target.checked}))}/>
            {t('Có ca cứu hộ hợp lệ','Qualified lifeguard coverage')}</label>
          <p>{t('Giới hạn gói đôi','Two-guest bundle limit')} · {limits.limit} · {t('Hòa vốn PA1','P1 break-even')} · {breakEvenNights(draft)??'—'}</p>
          <button type="button" onClick={()=>setDraft({...revenueDefaults})}>{t('Khôi phục giả định mẫu','Restore sample assumptions')}</button>
        </details>}
        {!target&&selectedScenario.options.map(o=><p key={o.id}><strong>{copy(o.name)}</strong> · {o.owner} · {fmt(o.cost)} {t('triệu ₫','VND m')} · {t('Thay đổi dự kiến','Expected change')} {selectedScenario.direction==='up'?'+':'−'}{o.change}. {copy(o.reason)}</p>)}
        <button type="button" data-sim-action="apply" onClick={()=>apply(()=>{sim.choose(option,draft);const result=sim.ask(target?'A06':sim.option.owner,'forecast');listen(result);enqueue([result],copy(sim.option.name));})}>{t('Tính lại phương án','Recalculate proposal')}</button>
      </>}
      {target&&<div className="mg72-compare"><table><thead><tr><th>{t('Phương án','Proposal')}</th><th>{t('Doanh thu','Revenue')}</th><th>{t('Lãi góp','Contribution')}</th><th>ADR</th><th>RevPAR</th></tr></thead>
        <tbody>{[{item:{id:'baseline',name:['Cơ sở','Baseline'] as Copy},result:forecast('baseline',s.draft,s.day+1)},...sim.comparison].map(({item,result})=>
          <tr key={item.id}><th>{copy(item.name)}</th><td>{fmt(result.revenue)}</td><td>{fmt(result.contribution)}</td><td>{fmt(result.adr)}</td><td>{fmt(result.revpar)}</td></tr>)}</tbody></table>
        <small>{t('Triệu ₫ · phần kỳ còn lại','VND m · remaining period')}</small>
      </div>}
      {decisionReady&&<>
        <label>{t('Lý do hoặc yêu cầu sửa','Rationale or requested revision')}<input data-sim-reason value={reason} maxLength={200} onChange={e=>setReason(e.target.value)}/></label>
        <div className="mg-row">
          <button type="button" data-sim-action="approve" onClick={()=>apply(()=>{if(s.choice!==option||s.draft!==draft)sim.choose(option,draft);sim.decide('approve',reason);setTab('report');})}>{t('Duyệt và ký','Approve and sign')}</button>
          <button type="button" data-sim-action="reject" onClick={()=>apply(()=>{if(s.choice!==option)sim.choose(option,draft);sim.decide('reject',reason);})}>{t('Từ chối','Reject')}</button>
        <button type="button" data-sim-action="revise" onClick={()=>apply(()=>{sim.choose(option,draft);listen(sim.demandRevision(reason||t('Cần bổ sung căn cứ','Additional evidence required'),target?'A06':sim.option.owner));})}>{t('Yêu cầu sửa','Request revision')}</button>
        </div>
      </>}
      {s.phase==='running'&&<div className="mg-row">{[1,7,14].filter(day=>day>s.day).map(day=><button key={day}
        data-sim-step={day} onClick={()=>apply(()=>sim.advance(day))}>{t('Đến ngày','Advance to day')} {day}</button>)}</div>}
      {s.phase==='review'&&<div className="mg-row">
        {target&&<><button data-sim-action="visitors" onClick={()=>apply(()=>{sim.incident('visitors');setDraft({...s.draft});})}>{t('Tăng khách ngoài','More day guests')}</button>
          <button data-sim-action="lifeguard" onClick={()=>apply(()=>{sim.incident('lifeguard');setDraft({...s.draft});})}>{t('Mất ca cứu hộ','Lifeguard unavailable')}</button></>}
        <button data-sim-action="resume-plan" onClick={()=>apply(()=>sim.resumePlan())}>{t('Tiếp tục phương án','Continue approved plan')}</button>
        <button data-sim-action="reopen" onClick={()=>apply(()=>sim.invite())}>{t('Họp lại','Reconvene')}</button>
      </div>}
    </section>;
  }
  function directory() {
    return <section className="mg-stack">
      <label>{t('Tìm vai trò','Find role')}<input value={filter} onChange={e=>setFilter(e.target.value)}/></label>
      <select aria-label={t('Bộ phận','Department')} value={group} onChange={e=>setGroup(Number(e.target.value))}>
        <option value={-1}>{t('12 khối','12 departments')}</option>{teams.map((name,i)=><option key={i} value={i}>{copy(name)}</option>)}
      </select>
      <div className="mg72-directory">{shown.map(item=><button key={item.id} aria-pressed={item.id===contact} data-sim-contact={item.id}
        onClick={()=>{setContact(item.id);setTab('chat');}}>{item.id} · {copy(item.name)}</button>)}</div>
    </section>;
  }
  function conversation() {
    return <section className="mg-stack">
      <label>{t('Người nhận','Recipient')}<select value={contact} onChange={e=>setContact(e.target.value as AgentId)}>
        {registry.map(item=><option key={item.id} value={item.id}>{item.id} · {copy(item.name)}</option>)}</select></label>
      <p>{copy(selected.objective)} · {copy(selected.department)}</p>
      <div className="mg-row"><select aria-label={t('Tác vụ','Request')} value={intent} onChange={e=>setIntent(e.target.value)}>
        {Object.entries(requestLabels).map(([id,label])=><option key={id} value={id}>{copy(label)}</option>)}</select>
        <button type="button" data-sim-action="ask" disabled={contact==='A02'} onClick={()=>ask()}>{t('Gửi yêu cầu','Send request')}</button></div>
      {s.scenarioId==='SC01'&&<div className="mg-row">
        <button onClick={()=>ask('A07','forecast')}>{t('Hòa vốn khi giảm giá','Discount break-even')}</button>
        {decisionReady&&['8 gói mỗi ngày','Tắt ưu đãi cuối tuần','Nếu thiếu cứu hộ'].map((label,i)=>{
          const text=t(label,['8 bundles a day','Disable weekend discounts','If no lifeguard'][i]);
          return <button key={label} onClick={()=>explore(text)}>{text}</button>;
        })}
        <button onClick={()=>ask('A69','evidence')}>{t('Nguồn số liệu','Evidence source')}</button>
      </div>}
      {canConnect&&connection==='connected'?<form className="mg-row" onSubmit={send}>
        <input aria-label={t('Câu hỏi','Question')} placeholder={t('Hỏi về dữ liệu phiên','Ask about session data')} value={question}
          onChange={e=>setQuestion(e.target.value)} maxLength={200} required/><button>{t('Hỏi','Ask')}</button></form>:
        <small>{t('Chế độ tĩnh dùng câu hỏi theo tình huống và phản hồi từ dữ liệu.','Static mode uses scenario questions and evidence-based responses.')}</small>}
      {busy>0&&<small role="status">{t('Đang bổ sung nhận định theo vai trò','Preparing role perspectives')} · {busy}</small>}
      {reportCard(reportEvent)}
    </section>;
  }
  function minutes() {
    return <section className="mg-stack" data-sim-summary>
      <h4>{report.title}</h4><p>{report.scenario} · {copy(selectedScenario.period)} · {t('Ngày','Day')} {s.day}</p>
      <dl className="mg-kpis">{[
        [t('Đầu kỳ','Opening'),report.initial],[t('Kết quả','Result'),report.result],[t('Kế hoạch','Target'),report.target],
        [t('Chênh lệch','Variance'),report.difference],[t('Chi triển khai','Spend'),report.spend],[t('Tham gia','Participants'),report.participants.length],
      ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{fmt(Number(value))}</dd></div>)}</dl>
      {report.plans.map(plan=><p key={plan.evidence}>{t('Ngày áp dụng','Effective day')} {plan.from} · {copy(selectedScenario.options.find(o=>o.id===plan.option)!.name)} · {plan.reason}</p>)}
      {report.dismissed.length>0&&<p>{t('Đã bác bỏ','Rejected')} · {report.dismissed.map(id=>copy(selectedScenario.options.find(o=>o.id===id)!.name)).join(', ')}</p>}
      <p>{t('Ngân sách','Budget')} · {fmt(selectedScenario.budget)} {t('triệu ₫','VND m')} · {t('Việc còn mở','Open tasks')} {report.tasks.filter(task=>task.status!=='closed').length}</p>
      {s.scenarioId==='SC01'&&s.day>0&&<p>{t('Lãi góp','Contribution')} {fmt(sim.totals.contribution)} · ADR {fmt(sim.totals.adr)} · RevPAR {fmt(sim.totals.revpar)} · {t('Công suất','Occupancy')} {fmt(sim.totals.occupancy)}%</p>}
      {report.days.map(day=><p key={day.day}>{t('Mốc','Checkpoint')} {day.day} · {fmt(day.result)} · CSAT {fmt(day.csat)}</p>)}
      {report.minutes.map(entry=><p key={entry.eventId}>{entry.from} · {entry.payload.report?copy(entry.payload.report.speech):entry.payload.detail??entry.type}</p>)}
      <ul className="mg72-lines">{report.tasks.map(task=><li key={task.id}><span>{task.owner} · {copy(task.criterion)}</span><small>{t('Hạn','Due')} {task.due} · {task.status}</small></li>)}</ul>
    </section>;
  }
  function meeting() {
    return <section className="mg-stack">
      <p>{copy(selectedScenario.issue)}</p>
      <div className="mg-row">
        {s.phase==='detected'&&<button onClick={()=>apply(()=>sim.invite())}>{t('Mời theo danh sách kịch bản','Invite the scenario roster')}</button>}
        {s.phase==='arriving'&&<button data-sim-action="open" onClick={()=>apply(()=>sim.open())}>{t('Khai mạc','Open meeting')}</button>}
        {decisionReady&&<><button data-sim-action="round" onClick={()=>apply(()=>{const outputs=sim.round();if(outputs.length)listen(outputs.at(-1)!);enqueue(outputs,t('Đánh giá phương án hiện tại','Assess the current proposal'));})}>{t('Điều phối báo cáo','Coordinate reports')}</button>
          <button onClick={()=>apply(()=>sim.newRound())}>{t('Mở vòng mới','Open a new round')}</button></>}
        {speaker&&<button onClick={()=>world.focusSpeaker()}>{t('Nhìn người nói','Focus speaker')}</button>}
        {speaker&&<button onClick={()=>{setSpeaker(undefined);if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel();}}>{t('Dừng lượt nói','Stop speaker')}</button>}
      </div>
      <small>{t('Vào ghế','Present')} {s.checkedIn.length}/{s.seats.length} · {t('Vòng','Round')} {s.round} · {s.autoTurns}/24 {t('lượt tự động','automatic turns')}</small>
      <div className="mg-row">{selectedScenario.agents.map(id=><button key={id} data-sim-speaker={id} aria-pressed={speaker===id}
        onClick={()=>ask(id,'report')}>{id} · {copy(agent(id)!.name)}</button>)}</div>
      {reportCard(reportEvent)}
      <details><summary>{t('Lượt phát biểu và ý kiến khác','Statements and dissent')}</summary>
        {s.events.filter(e=>e.type==='report'&&e.from!=='A02').slice(-24).reverse().map(e=>
          <button key={e.eventId} type="button" onClick={()=>listen(e)}>{e.from} · {copy(e.payload.report!.speech)} · {e.payload.report!.value} {copy(e.payload.report!.unit)}</button>)}
      </details>
      {decisionReady&&reportEvent&&reportEvent.from!=='A02'&&<button data-sim-action="challenge"
        onClick={()=>apply(()=>{const e=sim.challenge(reportEvent.eventId,reason||t('Kiểm tra giả định và rủi ro','Check assumptions and risks'));listen(e);enqueue([e],t('Phản biện căn cứ và rủi ro','Respond to the challenge'));})}>
        {t('Phản biện báo cáo đang xem','Challenge the selected report')}</button>}
      <div className="mg-row">{(['brief','finance','capacity','service'] as const).map((id,i)=><button key={id} aria-pressed={screen===id} onClick={()=>{setScreen(id);setMoves(n=>n+1);}}>
        {([t('Báo cáo','Report'),t('Tài chính','Finance'),t('Sức chứa','Capacity'),t('Dịch vụ','Services')])[i]}</button>)}</div>
      <small key={moves}>{slide.title} · {slide.value}</small>
      {actions()}
    </section>;
  }
  return <>
    {!hidden&&!surface&&!state.panel&&state.cinematicShot===undefined&&<div className="mg-hud" data-sim-phase={s.phase} data-sim-day={s.day}>
      <span><strong>{t('Kịch bản','Scenario')} · {s.scenarioId}</strong> · {t('Ngày','Day')} {s.day} · {formattedClock}</span>
      <button title="P / F" aria-label={t('Điện thoại','Smartphone')} onClick={()=>world.setManagementSurface('phone')}><Smartphone size={15}/></button>
      <button aria-label={t('Mục tiêu','Objectives')} onClick={()=>world.setManagementSurface('objectives')}><ClipboardList size={15}/></button>
      <button aria-label={t('Sơ đồ','Map')} onClick={()=>world.setManagementSurface('map')}><MapIcon size={15}/></button>
      {guide&&<button data-mg-guide={guide} onClick={()=>{world.interact(guide);focusCanvas();}}>{copy(guideNames[guide])}</button>}
      {state.executiveSeatId==='GM'&&<button data-mg-cinematic onClick={()=>world.present(0)}>{t('Trình diễn','Cinematic')}</button>}
    </div>}
    {!hidden&&!surface&&!state.panel&&state.cinematicShot===undefined&&<div className="mg-mobile" aria-label={t('Di chuyển','Movement')}>
      {(['w','a','s','d'] as const).map((key,i)=><button key={key} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);world.keys.add(key);}}
        onPointerUp={()=>world.keys.delete(key)} onLostPointerCapture={()=>world.keys.delete(key)}>{['↑','←','↓','→'][i]}</button>)}
    </div>}
    {!hidden&&state.cinematicShot!==undefined&&<div className="mg-cinema"><strong>{copy(shotNames[state.cinematicShot])}</strong><div className="mg-row">
      <button aria-label={t('Góc trước','Previous angle')} onClick={()=>world.present((state.cinematicShot!+7)%8)}>‹</button>
      <button aria-label={t('Góc tiếp','Next angle')} onClick={()=>world.present((state.cinematicShot!+1)%8)}>›</button>
      <button aria-pressed={playing} onClick={()=>setPlaying(!playing)}>{t('Tự chuyển','Auto Tour')}</button>
      <button onClick={()=>{world.present();setPlaying(false);focusCanvas();}}>{t('Về góc nhìn GM','Return to GM view')}</button>
    </div></div>}
    {!hidden&&surface&&<section className={'mg-panel mg-'+surface} role="dialog" aria-labelledby="mg72-title" data-mg-surface={surface}
      data-sim-phase={s.phase} data-sim-day={s.day} data-sim-scenario={s.scenarioId}>
      <header><h3 ref={modalHeading} tabIndex={-1} id="mg72-title">{surface==='phone'?'Aurelia Grand Saigon Phone':surface==='meeting'?'Executive Boardroom':
        surface==='map'?t('Sơ đồ tầng điều hành','Executive floor map'):surface==='laptop'?t('Laptop điều hành','Executive laptop'):
        surface==='pantry'?'Executive Pantry':surface==='document'?t('Hồ sơ điều hành','Executive documents'):t('Điều hành','Session controls')}</h3>
        <button aria-label={t('Đóng','Close')} onClick={close}><X size={16}/></button></header>
      <div className="mg-panel-body">
        {error&&<p role="alert" className="mg-warning">{error}</p>}
        {surface==='phone'&&<>
          <nav className="mg-apps">{Object.entries(tabs).map(([id,title])=><button key={id} data-sim-app={id} aria-pressed={tab===id} onClick={()=>setTab(id as Tab)}>{copy(title)}</button>)}</nav>
          {tab==='cases'&&<div className="mg-stack">
            <p><strong>{t('Kịch bản','Scenario')} · {s.scenarioId}</strong> · {copy(phases[s.phase])} · {formattedClock}</p>
            {reportCard(sim.event(s.reports.A67))}
            <p>{copy(selectedScenario.metric)} · {fmt(selectedScenario.value)} → {fmt(selectedScenario.goal)} · {copy(selectedScenario.period)}</p>
            <label>{t('Chọn kịch bản','Choose scenario')}<select aria-label={t('Kịch bản','Scenario')} data-sim-select value={s.scenarioId}
              onChange={event=>replace(event.target.value)}>{scenarios.map(item=><option key={item.id} value={item.id}>{item.id} · {copy(item.name)}</option>)}</select></label>
            <button data-sim-action="continue" onClick={close}>{t('Tiếp tục phiên','Resume session')}</button>
          </div>}
          {tab==='people'&&directory()}
          {tab==='chat'&&conversation()}
          {tab==='meeting'&&invitation()}
          {tab==='tasks'&&<><p>{t('Đầu việc sau phê duyệt','Assignments after approval')}</p>{minutes()}</>}
          {tab==='report'&&minutes()}
          {tab==='settings'&&<section className="mg-stack">
            <p>{canConnect?t('Qwen3 4B cục bộ','Local Qwen3 4B'):t('Bản tĩnh · dữ liệu','Static · synthetic data')} · {connection==='connected'?t('Đã kết nối','Connected'):connection==='testing'?t('Đang kiểm tra','Checking'):t('Dùng quy tắc','Rule-based')}</p>
            {canConnect&&<button data-sim-connect disabled={connection==='testing'} onClick={()=>void connect()}>{t('Kiểm tra lại kết nối','Check connection')}</button>}
            <label className="mg72-toggle"><input type="checkbox" checked={voice} onChange={e=>setVoice(e.target.checked)}/>{t('Đọc báo cáo bằng giọng cục bộ','Read reports using local speech')}</label>
            <small>{t('Phiên','Session')} {s.sessionId.slice(0,20)} · {t('Seed','Seed')} {s.seed}</small>
          </section>}
        </>}
        {surface==='meeting'&&meeting()}
        {surface==='laptop'&&<>{actions()}{minutes()}</>}
        {surface==='document'&&(state.managementRoleCard?<article className="mg72-card">
          <strong>{state.managementRoleCard} · {copy(agent(state.managementRoleCard)?.name??['Nhân sự','Staff'])}</strong>
          <p>{copy(agent(state.managementRoleCard)?.objective??['Báo cáo theo chức vụ','Report by role'])}</p>
        </article>:minutes())}
        {surface==='pantry'&&<div className="mg-row">{(['water','coffee','tea'] as const).map((id,i)=><button key={id} onClick={()=>{world.servePantry(id);focusCanvas();}}>
          {[t('Lấy nước','Pour water'),t('Pha cà phê','Make coffee'),t('Rót trà','Pour tea')][i]}</button>)}</div>}
        {surface==='inspection'&&<>{reportCard(reportEvent)}<button onClick={()=>ask(state.floor===5?'A65':'A31')}>{t('Yêu cầu kiểm tra tại chỗ','Request on-site inspection')}</button></>}
        {surface==='map'&&<svg viewBox="-11 -8 22 14" role="img" aria-label={t('Mặt bằng tầng 2','Level 2 plan')}>
          <rect x="-10.85" y="-7.77" width="21.7" height="13.65" fill="#f5ecda"/>
          {[{rect:boardroom.bounds,vi:'Phòng họp',en:'Boardroom'},...executiveRooms].map(({rect:[x,z,w,d],vi,en})=><g key={vi}>
            <rect x={x-w/2} y={z-d/2} width={w} height={d} fill="#e6d7b6" stroke="#9c7939" strokeWidth=".05"/><text x={x} y={z+.08} textAnchor="middle" fontSize=".29">{t(vi,en)}</text></g>)}
        </svg>}
        {surface==='objectives'&&<section className="mg-stack">
          <strong>{s.scenarioId} · {copy(selectedScenario.name)}</strong><p>{copy(selectedScenario.issue)}</p>
          <p>WASD · E · P/F · Esc · M</p>
          <div className="mg-row">
            {s.phase!=='closed'&&s.phase!=='cancelled'&&<button onClick={()=>apply(()=>s.phase==='paused'?sim.unpause():sim.pause())}>{s.phase==='paused'?t('Tiếp tục','Resume'):t('Tạm dừng','Pause')}</button>}
            {!['closed','cancelled'].includes(s.phase)&&<button onClick={()=>apply(()=>sim.close())}>{t('Hủy phiên','Cancel session')}</button>}
            <button onClick={()=>replace(s.scenarioId)}>{t('Thử lại cùng seed','Replay same seed')}</button>
            <button onClick={()=>setDeletePrompt(!deletePrompt)}>{t('Xóa phiên đã lưu','Erase saved session')}</button>
          </div>
          {deletePrompt&&<button onClick={()=>replace(s.scenarioId,true)}>{t('Xác nhận xóa phiên hiện tại','Confirm erase saved session')}</button>}
        </section>}
      </div>
    </section>}
  </>;
}
