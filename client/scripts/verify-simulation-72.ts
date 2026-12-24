import assert from 'node:assert/strict';
import { mkdirSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { scenarios,scenarioAgents } from '../src/pages/hotel-tour/management/simulation/scenarios';
import { Simulation,clearSimulation,loadSimulation,saveSimulation, registry, type SimEvent } from '../src/pages/hotel-tour/management/simulation/session';
import { breakEvenNights,capacity,forecast,revenueDefaults,totalDays } from '../src/pages/hotel-tour/management/simulation/revenue';

const out=resolve('../docs/maison-an-v7/evidence');
mkdirSync(out,{recursive:true});
assert.equal(registry.length,72);
assert.deepEqual(registry.map(row=>row.id),Array.from({length:72},(_,i)=>'A'+String(i+1).padStart(2,'0')));
assert.equal(new Set(registry.map(row=>row.block)).size,12);
assert.equal(scenarios.length,15);
assert.equal(new Set(scenarios.flatMap(scenarioAgents)).size,72);
for(const role of registry){
  assert.ok(role.name.every(Boolean)&&role.objective.every(Boolean)&&role.fallback.every(Boolean));
  assert.ok(role.inputs.length&&registry.some(item=>item.id===role.recipient));
}
const base=forecast('baseline',revenueDefaults),p1=forecast('discount',revenueDefaults),
  p2=forecast('bundle',revenueDefaults),p3=forecast('marketing',revenueDefaults),combined=forecast('combined',revenueDefaults);
assert.deepEqual([base.nights,base.revenue,base.contribution],[336,672,504]);
assert.deepEqual([p1.revenue,p1.contribution,breakEvenNights(revenueDefaults)],[666.4,470.4,420]);
assert.deepEqual([p2.revenue,p2.contribution,p2.spend],[929.6,658.2,25]);
assert.deepEqual([p3.revenue,p3.contribution,p3.spend],[756,532,35]);
assert.deepEqual([p2.adr,p2.revpar],[2,1.6]);
assert.equal(combined.nights,(24+8+3-1)*14);
assert.equal(combined.spend,60);
assert.equal(capacity(revenueDefaults).limit,12);
assert.equal(capacity({...revenueDefaults,outsidePool:30}).limit,5);
assert.equal(capacity({...revenueDefaults,lifeguard:false}).limit,0);
assert.equal(forecast('discount',{...revenueDefaults,discountDays:10}).nights,28*10+24*4);

const byId=new Map<string,{id:string;scenario:string;input:string;output:string;consumer:string;effect:string;source:string;status:string}>();
const runs:{scenario:string;options:[string,string];results:number[];costs:number[];events:number;reports:number;revision:boolean;days:number[];seed:number}[]=[];
const logs:Record<string,SimEvent[]>={};
const evaluateLog=(sim:Simulation)=>{
  const events=sim.state.events, ids=new Set<string>(), found=new Map<string,SimEvent>();
  for(const event of events) {
    assert.ok(!ids.has(event.eventId),'duplicate '+event.eventId);
    assert.ok(!event.parentId||found.has(event.parentId),'causal link '+event.eventId);
    assert.ok(event.evidenceIds.every(id=>id.startsWith('facts:')||found.has(id)));
    ids.add(event.eventId);found.set(event.eventId,event);
    if(event.type!=='report')continue;
    const report=event.payload.report!;
    assert.ok(report.speech.every(Boolean)&&report.next.every(Boolean)&&report.unit.every(Boolean),'empty report '+event.from);
    assert.equal(report.missing.length,0,sim.scenario.id+' '+event.from+' missing '+report.missing.join(','));
    assert.ok(Number.isFinite(report.value),'non-finite report '+event.from);
    const receipt=events.find(item=>item.type==='ack'&&item.parentId===event.eventId&&item.from===event.to);
    assert.ok(receipt,'unconsumed report '+event.from);
    const downstream=events.find(item=>item.type==='report'&&item.evidenceIds.includes(event.eventId));
    const task=sim.state.tasks.find(item=>item.owner===event.from);
    const impact=downstream?'Căn cứ '+downstream.from:task?'Đầu việc '+task.status:
      report.escalation?'Chuyển cấp / cần xác minh':'Đã ghi nhận để đối chiếu quyết định';
    const trigger=sim.event(event.parentId);
    if(event.from==='A02')assert.ok(trigger?.type==='decision'&&trigger.source==='player');
    if(!byId.has(event.from))byId.set(event.from,{id:event.from,scenario:sim.scenario.id,input:event.parentId??'—',
      output:report.speech[0]+' · '+report.value+' '+report.unit[0], consumer:receipt.from,
      effect:event.from==='A02'?'A05 ghi biên bản theo quyết định GM':impact,source:event.from==='A02'?'player':event.source,status:event.status});
  }
  assert.ok(events.some(event=>event.type==='decision'&&event.from==='A02'&&event.source==='player'));
  assert.ok(events.some(event=>event.type==='route'&&event.from==='A68'&&event.status==='delivered'));
  assert.ok(events.some(event=>event.type==='close'));
};
function complete(id:string,index:number,seed=72) {
  const sim=Simulation.start(id,seed,'sim-test-'+id+'-'+index);
  sim.invite();
  for(const role of [...sim.state.late])sim.remind(role);
  for(const role of sim.state.seats)sim.arrive(role);
  assert.equal(new Set(sim.state.seats).size,sim.state.seats.length);
  assert.ok(sim.state.checkedIn.length<=12);
  sim.open();
  const rounds=sim.round();
  assert.ok(rounds.length);
  const revision=sim.demandRevision('Xác minh giả định và người chịu trách nhiệm.');
  assert.equal(revision.payload.action,'revision');
  for(const role of sim.active.filter(role=>role!=='A02'&&!sim.state.reports[role]))sim.ask(role);
  const proposal=sim.scenario.options[index];
  sim.choose(proposal.id);
  sim.decide('reject','Bác phương án khi chưa đủ bằng chứng.');
  assert.equal(sim.totals.spend,0);
  assert.equal(sim.state.approvals.length,0);
  const evidence=sim.ask(proposal.owner);sim.challenge(evidence.eventId,'Thử phản biện kết quả.');
  assert.throws(()=>sim.decide('approve','Sai người ký','A01'),/permission/);
  sim.decide('approve','Duyệt trong hạn mức mô phỏng sau khi so sánh.');
  assert.equal(sim.state.phase,'running',id+' approval');
  sim.advance(1);sim.advance(7);assert.equal(sim.state.phase,'review');
  const past=JSON.stringify(sim.state.days);
  sim.resumePlan();sim.advance(14);
  assert.equal(JSON.stringify(sim.state.days.slice(0,7)),past);
  assert.equal(sim.state.phase,'closed');
  assert.ok(sim.state.tasks.length&&sim.state.tasks.every(task=>Boolean(task.evidenceId)));
  assert.ok(sim.active.every(role=>sim.event(sim.state.reports[role])||sim.state.events.some(event=>event.type==='report'&&event.from===role)));
  assert.equal(sim.state.events.filter(event=>event.type==='complete').length,sim.state.tasks.length);
  evaluateLog(sim);
  return sim;
}
for(const scenario of scenarios) {
  const left=complete(scenario.id,0), right=complete(scenario.id,1);
  assert.notEqual(left.report('vi').result,right.report('vi').result,scenario.id+' branches');
  logs[left.state.sessionId]=left.state.events;
  logs[right.state.sessionId]=right.state.events;
  runs.push({scenario:scenario.id,options:[scenario.options[0].id,scenario.options[1].id],
    results:[left.report('vi').result,right.report('vi').result],costs:[left.totals.spend,right.totals.spend],
    events:right.state.events.length,reports:right.state.events.filter(event=>event.type==='report').length,revision:true,days:[1,7,14],seed:72});
}
assert.equal(byId.size,72);
assert.deepEqual(complete('SC01',1).state.days,complete('SC01',1).state.days);
const candidate=Simulation.start('SC01',72,'sim-safety');
candidate.invite();candidate.open();candidate.round();
candidate.choose('bundle',{lifeguard:false});
assert.throws(()=>candidate.decide('approve','Thiếu cứu hộ'),/lifeguard/);
candidate.choose('bundle',{lifeguard:true,outsidePool:40});
assert.throws(()=>candidate.decide('approve','Hồ bơi hết chỗ'),/capacity/);
candidate.choose('bundle',{outsidePool:16});candidate.ask('A47');candidate.decide('approve','Chạy thử có cứu hộ');
candidate.advance(7);candidate.incident('visitors');const completed=JSON.stringify(candidate.state.days);
candidate.incident('lifeguard');
assert.throws(()=>candidate.resumePlan(),/lifeguard/);
candidate.choose('tea');candidate.ask('A47');candidate.decide('approve','Dùng trà chiều thay hồ bơi');
candidate.advance(14);
assert.equal(JSON.stringify(candidate.state.days.slice(0,7)),completed);
assert.equal(candidate.totals.spend,25);
assert.equal(totalDays(candidate.state.days).nights,candidate.state.days.reduce((sum,day)=>sum+day.nights,0));

const control=Simulation.start('SC04',72,'sim-control');
const once=control.ask('A27','report',undefined,'test-idempotency');
assert.equal(control.ask('A27','report',undefined,'test-idempotency').eventId,once.eventId);
assert.throws(()=>control.ask('A02'),/permission/);
assert.equal(once.payload.report?.escalation,true); // overlapping shifts
assert.equal(control.ask('A28').payload.report?.value,13.68);
delete control.state.facts.wage;
assert.deepEqual(control.ask('A28').payload.report?.missing,['wage']);
control.pause();assert.throws(()=>control.ask('A27'),/phase/);control.unpause();
control.close();assert.equal(control.totals.spend,0);
const refusal=Simulation.start('SC13',72,'sim-refusal');refusal.invite();refusal.open();refusal.ask('A07');
refusal.state.facts.cash=20;refusal.decide('approve','Chuyển CEO xem xét');
assert.equal(refusal.state.approvals.length,0);assert.ok(refusal.state.events.some(e=>e.from==='A01'&&e.payload.action==='refused-capital'));

const store=new Map([['unrelated','untouched']]);
const storage:Storage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key),
  get length(){return store.size;},clear:()=>store.clear(),key:i=>[...store.keys()][i]??null};
assert.ok(saveSimulation(candidate,storage));assert.deepEqual(loadSimulation(storage)?.state,candidate.state);
clearSimulation(storage);assert.equal(loadSimulation(storage),undefined);assert.equal(store.get('unrelated'),'untouched');

const runtime=[...byId.values()].sort((a,b)=>a.id.localeCompare(b.id));
for(const row of runtime)assert.ok(logs[row.input.split('.')[0]].some(e=>e.eventId===row.input),'Missing trace for '+row.id);
const replay=Simulation.start('SC01',72);
replay.invite();replay.open();replay.round();replay.round();replay.round();
assert.equal(replay.round().length,0);assert.ok(replay.state.autoTurns<=24);assert.equal(replay.state.phase,'waiting');
replay.newRound();assert.ok(replay.round().length);
replay.choose('combined');replay.ask('A07');replay.decide('approve','Kiểm tra không lách duyệt lại');
replay.advance(7);replay.choose('combined',{bundleSpend:200});assert.throws(()=>replay.resumePlan(),/option/);
const matrix=registry.map(row=>[row.id,row.name[0],row.name[1],row.department[0],row.objective[0],row.kpi[0],row.inputs.join(', '),row.recipient,row.model?'Qwen + quy tắc':row.role==='player'?'GM':'Quy tắc',
  scenarios.filter(caseItem=>scenarioAgents(caseItem).includes(row.id)).map(item=>item.id).join(', ')].join(' | '));
writeFileSync(resolve(out,'../registry.md'),['# Danh mục vai trò và phân công','',
  'ID | Vai trò | English | Khối | Nhiệm vụ | Chỉ số | Dữ liệu được đọc | Nơi nhận mặc định | Chế độ | Kịch bản',
  '---|---|---|---|---|---|---|---|---|---',...matrix,''].join('\n'));
const columns=['id','scenario','input','output','consumer','effect','source','status'] as const;
const csv=(value:string)=>'"'+value.replaceAll('"','""')+'"';
writeFileSync(resolve(out,'agent-runtime.csv'),'﻿'+columns.join(',')+'\n'+runtime.map(row=>columns.map(key=>csv(row[key])).join(',')).join('\n')+'\n');
writeFileSync(resolve(out,'scenario-runs.json'),JSON.stringify(runs,null,2));
writeFileSync(resolve(out,'event-log.json'),JSON.stringify(logs));
writeFileSync(resolve(out,'finance-checks.json'),JSON.stringify({base,p1,p2,p3,combined,breakEven:420,limit:12,reviewAfterVisitors:true},null,2));
console.log(JSON.stringify({registry:72,executedAgents:runtime.length,completedScenarios:runs.length,completedBranches:runs.length*2,
  revisedScenarios:runs.length,liveModelRuns:0,validation:'causality, receipts, limits, review, persistence and deterministic arithmetic'}));
