import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
import {createSimulationAi} from './simulation-ai';
import {agent} from '../src/pages/hotel-tour/management/simulation/registry';
async function verify(){
 const server=createSimulationAi();
 await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
 const addr=server.address();assert(addr&&typeof addr==='object');
 try{
   const endpoint='http://127.0.0.1:'+addr.port+'/route';
   const post=(origin:string,id:string)=>fetch(endpoint,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
     body:JSON.stringify({agentId:id,question:'Tôi muốn biết định lượng nguyên liệu cho bếp, ai phụ trách?',evidence:'',summary:'Chỉ tìm người trong khách sạn.',language:'vi'})});
   const origin='http://127.0.0.1:14602';
   assert.equal((await post('https://example.invalid','A68')).status,403);
   assert.equal((await post(origin,'A02')).status,400);
   const start=performance.now(),res=await post(origin,'A68');
   const data=await res.json();
   const log={code:res.status,ms:Math.round(performance.now()-start),agent:data.agentId,role:data.recipient,intent:data.intent};
   writeFileSync('../docs/maison-an-v7/evidence/router.json',JSON.stringify(log,null,2));console.log(log);
   assert.ok(res.ok&&agent(data.recipient)&&data.agentId==='A68');
   assert.ok(['A44','A48','A50'].includes(data.recipient),'Validate chosen kitchen role');
   assert.equal(data.intent,'question','The request asks who handles kitchen quantities');
 }finally{server.close();}
}
verify().catch(e=>{console.error(e);process.exitCode=1});

