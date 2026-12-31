import { agent, registry, type Assessment } from './registry';
import { capacity, forecast, isBundle, round, revenueDay, revenueDefaults, totalDays, validRevenue, type DayResult, type RevenueInputs, type RevenuePlan } from './revenue';
import { getScenario, say, scenarioAgents, scenarioFacts, type AgentId, type Copy, type Facts, type Language, type Option } from './scenarios';

type Source='rule'|'player'|'script'|'model'|'fallback';
type Kind='detect'|'invite'|'ack'|'arrival'|'route'|'request'|'report'|'challenge'|'revise'|'decision'|'task'|'late'|'complete'|'checkpoint'|'close'|'pause'|'resume'|'cancel'|'model';
type State='detected'|'invited'|'arriving'|'reporting'|'waiting'|'running'|'review'|'closed'|'paused'|'cancelled';
export interface Report {
  id:AgentId; speech:Copy; recommendation:Copy; assumptions:Copy; risk:Copy; next:Copy;
  value:number|null; unit:Copy; missing:string[]; escalation:boolean; recipient:AgentId;
}
export interface SimEvent {
  eventId:string; parentId?:string; round:number; from:AgentId; to:AgentId; type:Kind;
  payload:{ detail?:string; report?:Report; action?:string; opinion?:string; value?:number }; evidenceIds:string[];
  timestamp:number; status:'recorded'|'delivered'|'blocked'; source:Source;
}
export interface Task {
  id:string; owner:AgentId; due:number; criterion:Copy; status:'assigned'|'confirmed'|'late'|'closed'|'waived'; evidenceId?:string;
}
interface Approved { option:string; from:number; evidence:string; input:RevenueInputs; }
export interface Snapshot {
  criterion?:'contribution'|'revenue'|'csat';
  version:1; sessionId:string; scenarioId:string; propertyId:'AURELIA-SAIGON-SIM'; seed:number; minute:number; day:number;
  phase:State; previousPhase?:State; round:number; autoTurns:number; autoRounds:number; choice:string; draft:RevenueInputs;
  facts:Facts; events:SimEvent[]; reports:Record<string,string>; memory:Record<string,string[]>; minutes:string[];
  notices:AgentId[]; seats:AgentId[]; checkedIn:AgentId[]; late:AgentId[]; days:DayResult[]; tasks:Task[]; approvals:Approved[];
  dismissed:string[]; responses:number; activeModel:string[]; fallback:string[];
}
export class SimulationError extends Error { constructor(readonly code:string){super(code);} }
const managers = ['A01','A03','A04','A06','A07','A13','A19','A25','A31','A37','A43','A55','A61','A65','A67'] as AgentId[];
const poolOption=(option:string)=>['bundle','combined','custom'].includes(option);
const roundLimit=3, turnLimit=24;
const requireThat=(condition:unknown,code:string)=>{if(!condition) throw new SimulationError(code);};
const asText=(value:unknown,length=200)=>typeof value==='string'?value.trim().slice(0,length):'';

export class Simulation {
  private eventIndex=new Map<string,SimEvent>();
  constructor(public state:Snapshot) {
    for(const event of state.events) this.eventIndex.set(event.eventId,event);
  }
  static start(id:string,seed=72,sessionId?:string) {
    if(!sessionId)sessionId='sim-'+(typeof globalThis.crypto?.randomUUID==='function'
      ? globalThis.crypto.randomUUID() : Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
    const scenario=getScenario(id);
    if(!scenario) throw new SimulationError('scenario');
    const x=new Simulation({version:1,sessionId,scenarioId:id,propertyId:'AURELIA-SAIGON-SIM',seed,minute:480,day:0,
      phase:'detected',round:0,autoTurns:0,autoRounds:0,choice:scenario.options[0].id,draft:{...revenueDefaults},facts:scenarioFacts(scenario),
      events:[],reports:{},memory:{},minutes:[],notices:[],seats:[],checkedIn:[],late:[],days:[],tasks:[],approvals:[],dismissed:[],responses:0,activeModel:[],fallback:[]});
    const event=x.emit('detect','A68','A67',{detail:id},'script');
    x.ask('A67','briefing',event.eventId);
    return x;
  }
  get scenario(){return getScenario(this.state.scenarioId)!;}
  get totals(){return totalDays(this.state.days);}
  get lastPlan(){return this.state.approvals.at(-1);}
  get active(){return scenarioAgents(this.scenario);}
  get latestReport(){return this.state.events.slice().reverse().find(event=>event.type==='report');}
  event(id?:string){return id?this.eventIndex.get(id):undefined;}
  private remember(id:AgentId,event:string) {
    this.state.memory[id]=[...(this.state.memory[id]??[]),event].slice(-8);
  }
  private emit(type:Kind,from:AgentId,to:AgentId,payload:SimEvent['payload'],source:Source,parentId?:string,evidenceIds:string[]=[], status:SimEvent['status']='recorded',fixedId?:string) {
    requireThat(agent(from)&&agent(to),'identity');
    requireThat(!parentId||this.eventIndex.has(parentId),'parent');
    requireThat(evidenceIds.every(id=>id.startsWith('facts:')||this.eventIndex.has(id)),'evidence');
    const s=this.state, eventId=fixedId ?? s.sessionId+'.'+(s.events.length+1), previous=this.eventIndex.get(eventId);
    if(previous) return previous;
    const event:SimEvent={eventId,...(parentId?{parentId}:{}),round:s.round,from,to,type,payload,evidenceIds,status,source,timestamp:s.day*1440+s.minute};
    s.events.push(event);this.eventIndex.set(eventId,event);this.remember(from,eventId);this.remember(to,eventId);
    return event;
  }
  private context(eventType:string,decision?:'approve'|'reject'|'revise'|'submit') {
    const s=this.state;
    return {scenario:this.scenario,revenue:s.draft,criterion:s.criterion??'contribution',choice:s.choice,decisions:s.responses,reports:Object.keys(s.reports).length,
      open:s.tasks.filter(task=>!['closed','waived'].includes(task.status)).length,result:s.days.at(-1)?.result??this.scenario.value,day:s.day,eventType,decision};
  }
  private evaluate(id:AgentId, type:string, parentId:string, evidence:SimEvent[]=[], decision?:'approve'|'reject'|'revise'|'submit') {
    const s=this.state, profile=agent(id)!;
    const context=this.context(type,decision);
    const missing=profile.inputs.filter(key=>!Number.isFinite(s.facts[key]));
    const scoped=Object.fromEntries(profile.inputs.filter(key=>!missing.includes(key)).map(key=>[key,s.facts[key]]));
    let result:Assessment={value:0};
    if(!missing.length) {
      const reading=profile.evaluate(scoped,context);
      result=typeof reading==='number'?{value:reading}:reading;
    }
    const recipient=missing.length||result.flag?'A02':profile.recipient;
    const unit=id==='A06'&&s.scenarioId==='SC01'&&s.criterion==='revenue'?['triệu ₫ doanh thu','VND m revenue'] as Copy:
      id==='A06'&&s.scenarioId==='SC01'&&s.criterion==='csat'?['điểm hài lòng','CSAT score'] as Copy:
      id==='A27'&&s.scenarioId==='SC01'?['gói theo ca','bundles per shift'] as Copy:
      id==='A70'&&s.scenarioId==='SC01'?['gói tối đa','maximum packages'] as Copy:
      (id==='A06'&&s.scenarioId!=='SC01')?this.scenario.metric:profile.kpi;
    let speech=result.supplement ?? profile.action;
    if(type==='revision'){
      const alt=this.scenario.options.find(item=>item.id!==s.choice)!;
      const option=this.option;
      speech=['Đề nghị đối chiếu '+option.name[0]+' với '+alt.name[0]+' cùng '+alt.owner+'. '+speech[0],
        'Review '+option.name[1]+' against '+alt.name[1]+' with '+alt.owner+'. '+speech[1]];
    }
    if(type==='risk'||type==='challenge'){
      const option=this.option;
      const check=option.guard;
      const threshold=check?s.facts[check[0]]+' / '+check[1]:option.cost+' / '+this.scenario.budget;
      speech=[option.name[0]+' · '+(check?'Năng lực so với yêu cầu ':'Chi dự kiến so với trần ')+threshold+'. '+speech[0],
        option.name[1]+' · '+(check?'Capacity vs requirement ':'Planned spend vs cap ')+threshold+'. '+speech[1]];
    }
    const report:Report={id,speech:type==='challenge'?
      ['Cần kiểm chứng trước khi ký. '+speech[0]+' '+this.scenario.issue[0],
      'Verify before signing. '+speech[1]+' '+this.scenario.issue[1]]:speech,recommendation:profile.objective,unit,
      value:missing.length?null:round(result.value),missing,escalation:Boolean(missing.length||result.flag),recipient,
      assumptions:['Dữ liệu tổng hợp · '+this.scenario.period[0],'Synthetic data · '+this.scenario.period[1]],
      risk:missing.length?['Thiếu dữ liệu '+missing.join(', '),'Missing inputs '+missing.join(', ')]:result.flag?
        ['Cần xác minh điều kiện trước khi tiếp tục.','Verify the flagged condition before continuing.']:['Theo dõi tại mốc đánh giá.','Monitor at the review checkpoint.'],
      next:['Gửi '+recipient+' rà soát '+profile.name[0].toLowerCase(),'Send to '+recipient+' for '+profile.name[1].toLowerCase()+' review'],
    };
    requireThat(report.value===null||Number.isFinite(report.value),'invalid-result');
    const factIds=profile.inputs.filter(key=>!missing.includes(key)).map(key=>'facts:'+s.scenarioId+':'+key);
    const output=this.emit('report',id,recipient,{report,action:type},'rule',parentId,[...factIds,...evidence.map(e=>e.eventId)],missing.length?'blocked':'delivered');
    s.reports[id]=output.eventId;
    if(['A05','A68','A72'].includes(id)||type==='challenge'||decision) s.minutes.push(output.eventId);
    this.emit('ack',recipient,'A68',{action:'received',detail:id},'rule',output.eventId,[output.eventId],'delivered');
    return output;
  }

  invite(ids:AgentId[]=this.active,minute=495) {
    requireThat(['detected','invited','arriving','reporting','waiting','review'].includes(this.state.phase),'phase');
    requireThat(Number.isInteger(minute)&&minute>=480&&minute<1440,'time');
    const s=this.state, targets=[...new Set(ids)].filter(id=>id!=='A02'&&id!=='A68');
    requireThat(targets.length>0&&targets.every(id=>agent(id)),'identity');
    s.minute=minute;s.notices=targets;
    s.seats=[...targets].sort((a,b)=>(managers.includes(b)?1:0)-(managers.includes(a)?1:0)).slice(0,12);
    s.checkedIn=[];s.late=s.seats.filter((_,i)=>(i+s.seed)%11===0);
    const event=this.emit('invite','A02','A68',{detail:targets.join(' ')},'player');
    s.phase='invited';
    for(const id of targets) {
      const call=this.emit('invite','A68',id,{detail:s.seats.includes(id)?'boardroom':'remote'},'rule',event.eventId);
      this.emit(s.late.includes(id)?'late':'ack',id,'A05',{action:s.late.includes(id)?'late':'confirmed'},'script',call.eventId);
    }
    this.evaluate('A68','invitation-routing',event.eventId);
    s.phase='arriving';
  }
  remind(id:AgentId) {
    requireThat(this.state.late.includes(id)&&['arriving','reporting'].includes(this.state.phase),'late');
    const sent=this.emit('request','A02',id,{action:'remind'},'player');
    this.emit('ack',id,'A05',{action:'confirmed-after-reminder'},'rule',sent.eventId);
    this.state.late=this.state.late.filter(item=>item!==id);
  }
  arrive(id:AgentId, remote=false) {
    const s=this.state;
    if(!s.seats.includes(id)||s.checkedIn.includes(id)||!['arriving','reporting','waiting'].includes(s.phase)) return;
    if(s.late.includes(id)&&!remote) return;
    s.checkedIn.push(id);
    this.emit('arrival',id,'A05',{action:remote?'remote-after-delay':'seated'},'script');
  }
  open() {
    requireThat(['arriving','reporting','waiting'].includes(this.state.phase),'phase');this.state.phase='reporting';
    this.emit('request','A02','A05',{action:'open-meeting'},'player');
  }
  ask(id:AgentId,action='report',parentId?:string,requestId?:string) {
    requireThat(agent(id)&&id!=='A02','permission');
    requireThat(!['paused','cancelled'].includes(this.state.phase),'phase');
    if(requestId&&this.eventIndex.has(requestId)) {
      const request=this.event(requestId);
      requireThat(request?.type==='request'&&request.to===id,'duplicate');
      const existing=this.state.events.find(event=>event.type==='report'&&this.event(event.parentId)?.parentId===requestId);
      requireThat(existing,'duplicate'); return existing!;
    }
    const call=this.emit('request','A02',id,{action,detail:asText(action)},'player',parentId,[],'recorded',requestId);
    const route=this.emit('route','A68',id,{action:'scoped-assessment'},'rule',call.eventId,[],'delivered');
    // Only forward reports addressed to this recipient. The sender's other facts and private memory stay out.
    const evidence=Object.values(this.state.reports).map(key=>this.event(key))
      .filter((e):e is SimEvent=>e?.to===id&&e.from!==id&&e.status==='delivered');
    if(this.state.scenarioId==='SC01') {
      const dependency:Record<string,AgentId[]>={A07:['A14','A15'],A43:['A47','A65'],A25:['A27'],A70:['A43','A47','A65','A27'],A06:['A69','A07','A19','A70']};
      for(const required of dependency[id]??[]) {
        const available=this.event(this.state.reports[required]);
        if(available) {if(!evidence.includes(available))evidence.push(available);continue;}
        const follow=this.emit('request',id,required,{action:'dependency'},'rule',route.eventId,[],'delivered');
        evidence.push(this.evaluate(required,'dependency',follow.eventId));
      }
    }
    return this.evaluate(id,action,route.eventId,evidence);
  }
  challenge(reportId:string,reason:string) {
    const report=this.event(reportId);
    requireThat(['reporting','waiting','review'].includes(this.state.phase),'phase');
    requireThat(report?.type==='report'&&report.from!=='A02','evidence');
    const event=this.emit('challenge','A02',report!.from,{detail:asText(reason),action:'specific-proposal'},'player',reportId,[reportId]);
    this.state.minutes.push(event.eventId);
    return this.ask(report!.from,'challenge',event.eventId);
  }
  round() {
    const s=this.state;
    requireThat(['reporting','waiting'].includes(s.phase),'phase');
    if(s.autoRounds>=roundLimit||s.autoTurns>=turnLimit) {s.phase='waiting';return [];}
    s.autoRounds++;s.round++;
    const preferred:AgentId[]=['A69','A13','A07','A19','A43','A47','A65','A25','A70','A06'];
    const order=[...new Set([...(this.scenario.id==='SC01'?preferred:[]),...this.active])];
    const pending=order.filter(id=>!s.reports[id]&&id!=='A02');
    const outputs:SimEvent[]=[];
    for(const id of pending) {
      if(s.autoTurns>=turnLimit) break;
      if(s.reports[id]) continue;
      const before=s.events.length;
      outputs.push(this.ask(id,'automatic-report'));
      s.autoTurns+=s.events.slice(before).filter(event=>event.type==='report').length;
    }
    s.phase='waiting'; return outputs;
  }
  newRound() {
    requireThat(['reporting','waiting'].includes(this.state.phase),'phase');
    this.state.autoRounds=0;this.state.autoTurns=0;this.state.phase='reporting';
    for (const id of this.scenario.agents) delete this.state.reports[id];
    this.emit('request','A02','A68',{action:'manual-round'},'player');
  }
  choose(optionId:string,patch?:Partial<RevenueInputs>) {
    requireThat(this.scenario.options.some(item=>item.id===optionId),'option');
    requireThat(['detected','invited','arriving','reporting','waiting','review'].includes(this.state.phase),'phase');
    const s=this.state, next={...s.draft,...patch};
    requireThat(validRevenue(next),'inputs');
    const changed=optionId!==s.choice||Object.keys(next).some(key=>next[key as keyof RevenueInputs]!==s.draft[key as keyof RevenueInputs]);
    s.choice=optionId;s.draft=next;
    if(changed&&s.scenarioId==='SC01') {
      for(const id of ['A14','A15','A07','A43','A47','A65','A27','A70','A06']) delete s.reports[id];
      Object.assign(s.facts,{tea:next.tea,outsideTea:next.outsideTea,pool:next.pool,outsidePool:next.outsidePool,lifeguard:Number(next.lifeguard)});
    }
    this.emit('revise','A02','A68',{action:optionId},'player');
  }
  demandRevision(reason:string, id:AgentId='A06') {
    requireThat(['reporting','waiting','review'].includes(this.state.phase)&&agent(id),'phase');
    const e=this.emit('revise','A02',id,{detail:asText(reason)},'player');
    this.state.minutes.push(e.eventId);this.state.phase='reporting';
    return this.ask(id,'revision',e.eventId);
  }
  get option(){return this.scenario.options.find(item=>item.id===this.state.choice)!;}
  get comparison(){return this.scenario.id==='SC01'?this.scenario.options.map(item=>({item,result:forecast(item.id as RevenuePlan,this.state.draft,this.state.day+1,this.paid)})):[];}
  get paid(){
    const batch=this.state.approvals.filter(plan=>plan.from<=this.state.day);
    return [batch.some(plan=>isBundle(plan.option as RevenuePlan)&&this.state.days.some(day=>day.day>=plan.from&&day.bundles>0))?'bundle':'',
      batch.some(plan=>['marketing','combined'].includes(plan.option))?'marketing':''].filter(Boolean);
  }
  eligibility():string|undefined {
    const s=this.state,o=this.option;
    if(!['reporting','waiting','review'].includes(s.phase))return 'phase';
    if(this.scenario.id==='SC01') {
      if(!validRevenue(s.draft))return 'inputs';
      if(poolOption(o.id)&&!s.draft.lifeguard)return 'lifeguard';
      if(isBundle(o.id as RevenuePlan)&&capacity(s.draft,o.id==='tea').limit<=0)return 'capacity';
      const projected=forecast(o.id as RevenuePlan,s.draft,s.day+1,this.paid);
      if(this.totals.spend+projected.spend>this.scenario.budget)return 'budget';
    } else {
      if(o.guard&&!(s.facts[o.guard[0]]>=o.guard[1]))return 'capacity';
      if(this.totals.spend+o.cost>this.scenario.budget)return 'budget';
    }
    return undefined;
  }
  decide(choice:'approve'|'reject',reason:string, actor:AgentId='A02') {
    requireThat(actor==='A02','permission');
    requireThat(['reporting','waiting','review'].includes(this.state.phase),'phase');
    requireThat(Boolean(reason.trim()),'reason');
    const s=this.state,o=this.option;
    if(choice==='approve') {
      const condition=this.eligibility();requireThat(!condition,condition??'blocked');
      requireThat(this.scenario.agents.some(id=>this.event(s.reports[id])?.status==='delivered'),'report');
    }
    const evidence=this.active.map(id=>this.event(s.reports[id])).filter((e):e is SimEvent=>e?.type==='report'&&e.status==='delivered');
    const handled=this.emit('decision','A02','A05',{action:choice,detail:asText(reason)},'player',
      evidence.at(-1)?.eventId,evidence.map(e=>e.eventId));
    s.responses++;this.evaluate('A02',choice,handled.eventId,evidence,choice);
    s.minutes.push(handled.eventId); this.evaluate('A05','decision-minutes',handled.eventId);
    if(choice==='reject') {s.dismissed.push(o.id);s.phase='waiting';return;}
    if(this.scenario.id==='SC13'||(this.scenario.id==='SC15'&&o.owner==='A01')) {
      const submitted=this.emit('request','A02','A01',{action:'capital-submission',value:o.cost},'player',handled.eventId);
      const ceo=this.evaluate('A01','capital-review',submitted.eventId);
      if(ceo.payload.report?.escalation || o.cost>s.facts.capitalLimit || o.cost>s.facts.cash) {
        s.dismissed.push(o.id);s.phase='waiting';
        this.emit('decision','A01','A02',{action:'refused-capital'},'rule',ceo.eventId,[ceo.eventId],'blocked');
        return;
      }
      this.emit('decision','A01','A02',{action:'conditional-authorisation'},'rule',ceo.eventId,[ceo.eventId],'delivered');
    }
    s.approvals.push({option:o.id,from:s.day+1,evidence:handled.eventId,input:{...s.draft}});
    s.phase='running';this.assign(o,handled);
  }
  private assign(o:Option,parent:SimEvent) {
    const s=this.state, owners=this.scenario.id==='SC01' ? [...new Set([o.owner,'A19','A47','A65','A27','A07'] as AgentId[])] :
      [...new Set([o.owner,...this.scenario.agents.filter(id=>id!=='A01').slice(0,3)])];
    for(const [i,id] of owners.entries()) {
      const role=agent(id)!;
      const e=this.emit('task','A05',id,{action:o.id,value:s.day+1+i%3,detail:role.action[1]},'rule',parent.eventId,[parent.eventId],'delivered');
      s.tasks.push({id:e.eventId,owner:id,due:Math.min(this.scenario.days,s.day+1+i%3),criterion:role.action,status:'assigned'});
    }
  }
  acknowledge(id:string, actor:AgentId) {
    const task=this.state.tasks.find(item=>item.id===id);
    requireThat(task&&task.owner===actor&&task.status==='assigned','permission');
    task!.status='confirmed';
    this.emit('ack',actor,'A05',{action:'task-confirmed'},'rule',id,[id],'delivered');
  }
  private checkpointTasks() {
    const s=this.state, plan=this.lastPlan!;
    for(const task of s.tasks.filter(item=>!['closed','waived'].includes(item.status))) {
      if(task.status==='assigned') this.acknowledge(task.id,task.owner);
      if(s.day<task.due) continue;
      if(this.scenario.id==='SC01'&&task.owner==='A65'&&poolOption(plan.option)&&!s.draft.lifeguard) {
        if(task.status!=='late') this.emit('late',task.owner,'A05',{action:'lifeguard-missing'},'script',task.id,[task.id],'blocked');
        task.status='late';continue;
      }
      const result=this.evaluate(task.owner,'task-evidence',task.id);
      if(result.status==='blocked'){
        this.emit('late',task.owner,'A05',{action:'missing-evidence'},'rule',task.id,[result.eventId],'blocked');
        task.status='late'; continue;
      }
      task.status='closed';task.evidenceId=result.eventId;
      this.emit('complete',task.owner,'A05',{action:'verified-day-'+s.day},'rule',task.id,[result.eventId],'delivered');
    }
  }
  advance(to:number) {
    requireThat(this.state.phase==='running'&&this.lastPlan,'phase');
    requireThat(Number.isInteger(to)&&to>this.state.day,'time');
    const s=this.state, plan=this.lastPlan!, option=this.scenario.options.find(o=>o.id===plan.option)!;
    const end=Math.min(to,s.day<7?7:this.scenario.days);
    while(s.day<end) {
      const day=s.day+1;
      const data=this.scenario.id==='SC01'?revenueDay(plan.option as RevenuePlan,plan.input,day,this.paid):this.caseDay(option,plan,day);
      if(this.scenario.id==='SC01')data.result=round((s.days.at(-1)?.result??0)+data.revenue);
      s.days.push(data);s.day=day;s.minute=1020;this.checkpointTasks();
      if([1,7,14].includes(s.day)) {
        const proofs=s.tasks.flatMap(task=>task.evidenceId?[task.evidenceId]:[]);
        const note=this.emit('checkpoint','A68','A72',{value:data.result,action:'day-'+day},'rule',plan.evidence,proofs);
        this.evaluate('A72','checkpoint',note.eventId);
      }
    }
    if(s.day===7) s.phase='review';
    if(s.day===this.scenario.days) this.close(false);
  }
  private caseDay(option:Option,plan:Approved,day:number):DayResult {
    const s=this.state, previous=s.days.at(-1)?.result ?? this.scenario.value;
    const trend=this.scenario.direction==='up'?1:-1;
    // Vary timing within a week, never the signed volume. Count people and shifts in whole units.
    const progress=(n:number)=>{
      const jitter=n%7?(((Math.imul(s.seed+n,2654435761)>>>27)%5)-2)*.08:0;
      const value=(n+jitter)*option.change/this.scenario.days;
      return ['SC05','SC11','SC13','SC14','SC15'].includes(s.scenarioId)?round(value):Math.round(value);
    };
    const blocked=s.tasks.some(task=>task.status==='late');
    const next=blocked?previous:previous+trend*(progress(day)-progress(day-1));
    const limit=s.scenarioId==='SC10'?Math.min(s.facts.group,s.facts.seats-s.facts.booked,
      option.id==='augment'?s.facts.portions+s.facts.stock:s.facts.portions):
      s.scenarioId==='SC07'?Math.min(s.facts.bar,s.facts.seats-s.facts.booked)*(option.id==='pilot'?1:2):
      s.scenarioId==='SC12'?s.facts.staff+Math.min(s.facts.trainees,s.facts.coaches*3):Infinity;
    const result=round(Math.min(limit,Math.max(0,next)));
    return {day,nights:0,rooms:0,bundles:0,roomRevenue:0,revenue:0,contribution:0,spend:day===plan.from?option.cost:0,
      capacity:0,workload:round(40+option.change*.2),csat:round(4.1+Math.min(.8,option.change/200)),result};
  }
  incident(kind:'visitors'|'lifeguard') {
    requireThat(this.state.phase==='review'&&this.scenario.id==='SC01','phase');
    const d=this.state.draft;
    if(kind==='visitors') {d.outsidePool=Math.min(d.pool,d.outsidePool+12);d.outsideTea=Math.min(d.tea,d.outsideTea+8);}
    else d.lifeguard=false;
    Object.assign(this.state.facts,{outsidePool:d.outsidePool,outsideTea:d.outsideTea,lifeguard:Number(d.lifeguard)});
    this.emit('detect','A65','A02',{action:kind},'script');
    for(const id of ['A43','A47','A65','A27','A70','A06']) delete this.state.reports[id];
  }
  resumePlan() {
    const s=this.state;
    requireThat(s.phase==='review'&&this.lastPlan,'phase');
    if(this.scenario.id==='SC01') {
      requireThat(!poolOption(this.lastPlan!.option)||s.draft.lifeguard,'lifeguard');
      requireThat(this.lastPlan!.option===s.choice,'option');
      requireThat(!isBundle(s.choice as RevenuePlan)||capacity(s.draft,s.choice==='tea').limit>0,'capacity');
      const original=this.lastPlan!.input;
      requireThat(Object.keys(original).every(k=>['outsidePool','outsideTea','lifeguard'].includes(k)||
        original[k as keyof RevenueInputs]===s.draft[k as keyof RevenueInputs]),'option');
      s.approvals.push({...this.lastPlan!,from:s.day+1,input:{...s.draft}});
    }
    this.emit('resume','A02','A68',{action:'continue-approved-plan'},'player');
    s.phase='running';
  }
  pause() {
    const s=this.state; requireThat(!['paused','closed','cancelled'].includes(s.phase),'phase');
    s.previousPhase=s.phase;s.phase='paused';this.emit('pause','A02','A68',{},'player');
  }
  unpause() {
    const s=this.state;requireThat(s.phase==='paused'&&s.previousPhase,'phase');
    s.phase=s.previousPhase!;s.previousPhase=undefined;this.emit('resume','A02','A68',{},'player');
  }
  close(cancel=true) {
    requireThat(!['closed','cancelled'].includes(this.state.phase),'phase');
    const e=this.emit(cancel?'cancel':'close',cancel?'A02':'A68','A05',{action:cancel?'cancelled':'finished'},cancel?'player':'rule');
    this.state.phase=cancel?'cancelled':'closed';this.state.minutes.push(e.eventId);
    this.evaluate('A05','close-minutes',e.eventId);this.evaluate('A72','final-report',e.eventId);
  }
  addPerspective(eventId:string, text:string|undefined) {
    const original=this.event(eventId);
    if(!original?.payload.report||!agent(original.from)?.model||['cancelled','closed'].includes(this.state.phase))return;
    const perspective=asText(text,330);
    const valid=Boolean(perspective&&!/[\d<>@\x00-\x1F]|https?:|\b(?:sql|select|insert|http)\b/i.test(perspective));
    const e=this.emit('model',original.from,'A02',{action:valid?'model-perspective':'role-fallback',opinion:valid?perspective:undefined},
      valid?'model':'fallback',eventId,[eventId],'delivered',eventId+'.voice');
    const dest=e.source==='model'?this.state.activeModel:this.state.fallback;
    if(!dest.includes(original.from))dest.push(original.from);
  }
  report(lang:Language) {
    const s=this.state;
    return {
      id:s.sessionId, title:s.scenarioId==='SC14'?'Executive Quarterly Report':s.scenarioId==='SC15'?'Executive Annual Report':'Executive Operations Report',
      scenario:say(this.scenario.name,lang), initial:this.scenario.value,target:this.scenario.goal,
      result:s.days.at(-1)?.result??this.scenario.value,difference:round((s.days.at(-1)?.result??this.scenario.value)-this.scenario.goal),
      plans:s.approvals.map(plan=>({...plan,reason:this.event(plan.evidence)?.payload.detail})), dismissed:s.dismissed,
      spend:this.totals.spend,days:s.days.filter(day=>[1,7,14].includes(day.day)),tasks:s.tasks,
      minutes:s.minutes.map(id=>this.event(id)!).filter(Boolean),participants:[...new Set([...s.events.filter(e=>e.type==='report').map(e=>e.from),...s.checkedIn])],
    };
  }
}

const key='maisonan.simulation.72.active.v1';
export function saveSimulation(simulation:Simulation,storage:Storage=localStorage) {
  try { storage.setItem(key,JSON.stringify(simulation.state)); return true; } catch { return false; }
}
export function loadSimulation(storage:Storage=localStorage) {
  try {
    const raw=storage.getItem(key);
    if(!raw||raw.length>3_000_000)return;
    const s:Snapshot=JSON.parse(raw);
    if(s.version!==1||s.propertyId!=='AURELIA-SAIGON-SIM'||!/^sim-[\w-]+$/.test(s.sessionId)||!getScenario(s.scenarioId)||
      !validRevenue(s.draft)||!Array.isArray(s.events)||!Array.isArray(s.tasks)||!Array.isArray(s.days)||
      s.events.some(event=>!agent(event.from)||!agent(event.to)))return;
    return new Simulation(s);
  } catch {return;}
}
export function clearSimulation(storage:Storage=localStorage) { try{storage.removeItem(key);}catch{/* storage unavailable */} }
export {registry};
