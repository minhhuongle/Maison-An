import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createSimulationAi, validPerspective } from './simulation-ai';
import { registry, Simulation } from '../src/pages/hotel-tour/management/simulation/session';
import { scenarios, scenarioAgents } from '../src/pages/hotel-tour/management/simulation/scenarios';

const response=(body:unknown)=>new Response(JSON.stringify(body),{status:200});
const path='/perspective';
const query=(agentId:string)=>({agentId,language:'vi',question:'Phương án nào cần kiểm tra trước khi duyệt?',
  evidence:'Tổng hợp mô phỏng cho khách sạn; cần đối chiếu công suất, chi phí và ca phục vụ.',summary:'Phiên mô phỏng Aurelia Grand Saigon.'});
const post=(url:string,body:object,signal?:AbortSignal,origin?:string)=>fetch(url+path,{
  method:'POST',headers:{'Content-Type':'application/json',...(origin?{Origin:origin}:{})},body:JSON.stringify(body),signal,
});
async function faultChecks(){
  for(const perspective of ['người dùng','Marketing Director','vai vai vai vai vai vai vai vai']){
    assert.equal(validPerspective({agentId:'A19',perspective},'A19'),false);
  }
  let mode='dirty',count=0,parallel=0,peak=0;
  const transport:typeof fetch=async(url,params)=>{
    if(String(url).endsWith('/api/tags'))return response({models:mode==='off'?[]:[{name:'qwen3:4b'}]});
    count++;parallel++;peak=Math.max(peak,parallel);
    try{
      if(mode==='off')throw new Error('synthetic disconnect');
      const payload=JSON.parse(String(params?.body));
      const id=payload.format.properties.agentId.enum[0];
      if(mode==='dirty'&&count===2)assert.doesNotMatch(payload.messages[1].content,/A19|30 triệu/);
      if(mode==='slow')await new Promise<void>((resolve,reject)=>{
        const timer=setTimeout(resolve,870);
        params?.signal?.addEventListener('abort',()=>{clearTimeout(timer);reject(new Error('aborted'));},{once:true});
      });
      return response({message:{content:mode==='dirty'?'not-json':JSON.stringify({agentId:id,perspective:'Giữ nguồn lực dự phòng cho khung giờ cao điểm.'})}});
    } finally{parallel--;}
  };
  const server=createSimulationAi(transport,400);
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const address=server.address();assert.ok(address&&typeof address==='object');
  const url='http://127.0.0.1:'+address.port;
  const sim=Simulation.start('SC01',72,'sim-fault');
  const initial=sim.state.day,record=sim.ask('A19');
  try {
    const bad=await post(url,{...query('A19'),question:'A19 đề xuất chiến dịch với ngân sách 30 triệu'});assert.equal(bad.status,422);assert.equal(count,2);
    sim.addPerspective(record.eventId,undefined);
    assert.ok(sim.state.fallback.includes('A19'));assert.equal(sim.state.day,initial);
    mode='off';assert.equal((await post(url,query('A19'))).status,503);
    assert.equal((await(await fetch(url+'/health')).json()).ready,false);
    mode='slow';assert.equal((await post(url,query('A19'))).status,503);
    mode='ok';
    const signals=await Promise.all([post(url,query('A19')),post(url,query('A67'))]);
    assert.ok(signals.every(item=>item.ok));assert.equal(peak,1);
    assert.equal((await post(url,query('A01'))).status,400);
    assert.equal((await post(url,query('A19'),undefined,'https://example.com')).status,403);
    assert.equal((await(await fetch(url+'/health')).json()).ready,true);
    const recovery=await signals[1].json();assert.ok(validPerspective(recovery,'A67'));
    sim.close();
    sim.addPerspective(record.eventId,recovery.perspective);
    assert.deepEqual(sim.state.activeModel,[]);
    return {badJson:true,disconnected:true,timeout:true,recovered:true,staleDiscard:true,queuePeak:peak};
  }finally{server.close();}
}
async function main() {
  const checks=await faultChecks();
  const out=resolve('../docs/maison-an-v7/evidence');mkdirSync(out,{recursive:true});
  writeFileSync(resolve(out,'bridge-fixtures.json'),JSON.stringify(checks,null,2));
  if(!process.argv.includes('--live'))return console.log(checks);
  const live=createSimulationAi();
  await new Promise<void>(resolve=>live.listen(0,'127.0.0.1',resolve));
  const address=live.address();assert.ok(address&&typeof address==='object');
  const url='http://127.0.0.1:'+address.port;
  try {
  assert.equal((await(await fetch(url+'/health')).json()).ready,true);
  const followup=process.argv.includes('--follow-up');
  const missed=followup?(JSON.parse(readFileSync(resolve(out,'ollama-live.json'),'utf8')) as {id:string;source:string}[])
    .filter(row=>row.source==='fallback').map(row=>row.id):[];
  const reports=[];
  for(const role of registry.filter(item=>item.model)){
    if(followup&&!missed.includes(role.id))continue;
    const scenario=scenarios.find(item=>scenarioAgents(item).includes(role.id))!;
    const sim=Simulation.start(scenario.id,72,'sim-live-'+role.id);
    const event=sim.ask(role.id);
    const before=performance.now();
    let code=0,ok=false,perspective='';
    try {
      const request={...query(role.id),evidence:event.payload.report?.speech[0]??'Dữ liệu tổng hợp.',summary:scenario.issue[0]};
      if(followup)Object.assign(request,{language:'en',question:'What question would you ask before a seasonal promotion? Use words only.',
        evidence:event.payload.report?.speech[1],summary:scenario.issue[1]});
      const call=await post(url,request,AbortSignal.timeout(90_000));code=call.status;
      if(call.ok){const output=await call.json();if(validPerspective(output,role.id)){sim.addPerspective(event.eventId,output.perspective);ok=sim.state.activeModel.includes(role.id);if(ok)perspective=output.perspective;}}
    } catch {code=0;}
    if(!ok)sim.addPerspective(event.eventId,undefined);
    const result={id:role.id,scenario:scenario.id,ms:Math.round(performance.now()-before),status:code,source:ok?'model':'fallback',perspective};
    reports.push(result);writeFileSync(resolve(out,followup?'ollama-follow-up.json':'ollama-live.json'),JSON.stringify(reports,null,2));console.log(result);
  }
  } finally {live.close();}
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
