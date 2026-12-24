import assert from 'node:assert/strict';
import { Journey, spots } from '../src/pages/hotel-tour/journey';
import { advance, approve, baseline, breakEven, defaultStrategy, discuss, inspect, newCampaign, openMeeting, resolveIncident,
  budgetTotal, scheduleMeeting, score, summarize, target, type Campaign, type Strategy } from '../src/pages/hotel-tour/management/engine';
import { agents, answer } from '../src/pages/hotel-tour/management/agents';
import { localProvider, validPerspective } from '../src/pages/hotel-tour/management/provider';

const finance = breakEven();
assert.equal(finance.discountedAdr,1_700_000);
assert.equal(finance.roomRevenue,3_570_000_000);
assert.equal(finance.gap,30_000_000);
assert.equal(finance.minimumNights,2118);
assert.equal(finance.occupancy.toFixed(2),'70.59');
assert.equal(baseline.nights / baseline.available,.6);
assert.equal(baseline.revenue * 115 / 100,target.revenue);
assert.equal(baseline.room / baseline.nights,baseline.adr);
assert.equal(baseline.room / baseline.available,baseline.revpar);
assert.equal(budgetTotal(defaultStrategy.budget),280);
assert.equal(scheduleMeeting(newCampaign(),'too early',8*60).status,'arrival');

function started(market: Campaign['market'] = 'normal', plan: Strategy = defaultStrategy) {
  let state = openMeeting(scheduleMeeting(newCampaign(market),'SC01',540));
  assert.equal(approve(state,plan).status,'meeting');
  for (const id of ['SIM-H8','SIM-H3','SIM-H6','SIM-H10']) state = discuss(state,id);
  assert.equal(approve(state,{...plan,budget:{...plan.budget,marketing:301}}).status,'meeting');
  return approve(state,plan);
}
function finish(initial: Campaign) {
  let state = advance(initial,30);
  assert.equal(state.status,'midterm');
  assert.equal(state.day,15);
  assert.ok(state.incidents.length);
  state = resolveIncident(state,state.incidents[0].id,'coordinate');
  assert.equal(state.incidentCosts,2_000_000);
  state = inspect(state,'roof');
  state = advance(approve(state,state.plan!),30);
  assert.equal(state.day,30);
  assert.equal(state.status,'finished');
  return state;
}
const base = finish(started());
assert.deepEqual(base,finish(started()));
const results = summarize(base);
assert.ok(results.nights <= results.available);
assert.equal(results.expense,base.days.reduce((sum,day) => sum + day.expense,0) + base.incidentCosts);
assert.equal(results.campaignCost,262_000_000);
assert.equal(results.profit,results.revenue-results.expense);
assert.ok(score(base).total <= 100);
const discount = finish(started('soft',{...defaultStrategy,price:'discount',food:'none',rollout:'pilot',
  budget:{...defaultStrategy.budget,marketing:20,food:0,staff:0,care:10}}));
assert.notEqual(summarize(discount).revenue,results.revenue);
assert.notEqual(summarize(discount).workload,results.workload);
assert.notEqual(summarize(discount).satisfaction,results.satisfaction);
assert.notEqual(score(discount).outcome,score(base).outcome);
assert.equal(new Set(agents.map(agent=>agent.id)).size,13);
assert.equal(answer(base,'điểm hòa vốn','vi').agentId,'SIM-H6');
assert.match(answer(base,'break even','en').speech,/70\.59%/);
assert.equal(validPerspective({agentId:'SIM-H6',perspective:'Consider demand.'},'SIM-H6'),true);
assert.equal(validPerspective({agentId:'SIM-H6',perspective:'Revenue 500'},'SIM-H6'),false);
assert.equal(validPerspective({agentId:'H6',perspective:'Consider demand.'},'SIM-H6'),false);
const previousFetch = globalThis.fetch;
async function checkProvider() {
  try {
    globalThis.fetch = async () => { throw new Error('offline'); };
    assert.equal(await localProvider.health(),'offline');
    assert.equal(await localProvider.answer('review','SIM-H6','fictional','en',new AbortController().signal),undefined);
    globalThis.fetch = async () => new Response(JSON.stringify({ready:true,agentId:'SIM-H6',perspective:'Consider demand.'}),{status:200});
    assert.equal(await localProvider.health(),'ready');
    assert.equal(await localProvider.answer('review','SIM-H6','fictional','en',new AbortController().signal),'Consider demand.');
  } finally { globalThis.fetch = previousFetch; }
}

const room = new Journey();
function until(test: () => boolean, label: string) {
  for (let i=0;i<2200;i++) { if (test()) return; room.update(1/30); }
  assert.fail(label+' '+JSON.stringify({state:room.get(), actor:room.actor, route:room.routeGuide()}));
}
room.startManagement();
for (const mode of ['overview','follow','flythrough','floor','cutaway','closeup'] as const) {
  room.view(mode);
  assert.equal(room.get().camera,'pov');
}
room.toggleCamera();
assert.equal(room.get().camera,'pov');
room.approachTarget('doors');until(()=>!room.get().destination,'bellboy arrival');room.interact('doors');until(()=>!!room.get().entrance,'door opens');
until(() => room.get().stage==='lobby','enter lobby');
assert.ok(spots(room.get()).some(({id}) => id==='staff-reader'));
room.approachTarget('staff-reader');until(()=>room.canReachLift()&&!room.get().destination&&!room.get().action,'arrival at staff lift');room.interact('staff-reader');
until(() => room.get().staffPhase==='OPEN','call internal lift');
room.interact('staff-board');
until(() => room.get().stage==='cabin','board staff lift');
assert.ok(room.chooseStaffFloor(room.get().floor===1?2:1));until(()=>room.get().staffPhase==='OPEN','arrive');room.interact('staff-exit');until(()=>room.get().staffPhase==='IDLE','release');
until(() => room.get().floor===6 && room.get().stage==='corridor','exit on level two');
until(()=>room.get().staffPhase==='IDLE','lift released');room.approachTarget('mg-entry');until(()=>!room.get().destination,'executive door');room.interact('mg-entry');
until(() => room.get().managementDoor===true && !room.get().action,'open glass door');
room.interact('mg-desk');
until(() => room.get().surface==='laptop','walk and sit at executive desk');
assert.equal(room.seated,true);
room.setManagementSurface();
room.interact('mg-room');
until(() => room.get().surface==='meeting','walk and sit at boardroom chair');
assert.equal(room.get().camera,'pov');
room.setManagementSurface();
room.approachTarget('staff-reader');until(()=>room.canReachLift()&&!room.get().destination&&!room.get().action,'arrival at staff lift');room.interact('staff-reader');
until(() => room.get().staffPhase==='OPEN','call internal lift on level two');
room.interact('staff-board');
until(() => room.get().stage==='cabin','board staff lift again');
assert.ok(room.chooseStaffFloor(room.get().floor===1?2:1));until(()=>room.get().staffPhase==='OPEN','arrive');room.interact('staff-exit');until(()=>room.get().staffPhase==='IDLE','release');
until(() => room.get().floor===1 && room.get().stage==='lobby','exit in lobby');
room.interact('lift-call');
until(() => room.get().stage==='cabin' && room.get().lift.phase==='ready','board lift');
room.interact('lift-5');
until(() => room.get().stage==='roof','arrival on rooftop');
room.closePanel();
assert.equal(room.get().camera,'pov');
room.interact('mg-pool');
until(() => room.get().surface==='inspection','rooftop inspection');
room.reset();
assert.equal(room.get().management,undefined);
until(() => room.get().camera==='overview','return to architectural overview');
checkProvider().then(() => console.log('V8 verified: financial baselines, repeatable strategy, incidents, 30-day reviews, agent fallback and first-person furniture/lift navigation.')).catch((error: unknown) => { console.error(error); process.exitCode = 1; });
