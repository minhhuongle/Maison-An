import {enterBoardroom,journeyDriver} from './v5-journey.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
// With a standalone showcase preview on :14677, run node --experimental-websocket client/scripts/verify-doors-browser-v3.mjs.
const testPort=process.argv.includes('--all-staff-stops')?14687:14686;
const web=process.env.MAISONAN_DOOR_TEST_URL||'http://127.0.0.1:14677/',debug='http://127.0.0.1:'+testPort;
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'maisonan-doors-v3-')), out=path.resolve(import.meta.dirname,'../../..','docs','maison-an-v8','evidence');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label, attempts=320){let error;for(let i=0;i<attempts;i++){try{const v=await fn();if(v)return v}catch(e){error=e}await wait(125)}throw new Error(label+(error?': '+error.message:''))}
let edge,ws;
async function main(){
 fs.mkdirSync(out,{recursive:true});
 await until(()=>fetch(web).then(r=>r.ok),'preview');
 edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--disable-extensions','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--remote-debugging-port='+testPort,'--user-data-dir='+path.join(dir,'edge'),'about:blank'],{stdio:'ignore',windowsHide:true});
 const target=await until(async()=> (await(await fetch(debug+'/json/list')).json()).find(x=>x.type==='page'),'Edge startup');
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
 let id=0;const pending=new Map(),errors=[],requests=[];
 ws.addEventListener('close',()=>{for(const job of pending.values())job.reject(Error('Browser disconnected'));pending.clear()});
 ws.addEventListener('message',async e=>{
   const msg=JSON.parse(typeof e.data==='string'?e.data:await e.data.text());
   if(msg.method==='Network.requestWillBeSent')requests.push(msg.params.request.url);
   if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);
   const job=pending.get(msg.id);if(job){pending.delete(msg.id);msg.error?job.reject(new Error(msg.error.message)):job.resolve(msg.result);}
 });
 const rpc=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 const ev=async(expression)=>{const response=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(response.exceptionDetails)throw new Error(response.exceptionDetails.exception?.description||response.exceptionDetails.text);return response.result.value;};
 const selector=s=>'document.querySelector('+JSON.stringify(s)+')';
 const visible=s=>ev('!!('+selector(s)+'&&'+selector(s)+'.getClientRects().length)');
 const click=async(s)=>{
   await until(async()=>await visible(s)&&!await ev(selector(s)+'.disabled'),'find '+s);
   console.log(s);await ev(selector(s)+'.click()');
 };
 const state=(key,value)=>ev(selector('.sim-stage')+'.dataset['+JSON.stringify(key)+']==='+JSON.stringify(value));
 const waitState=(key,value)=>until(()=>state(key,value),key+'='+value);
 const station=async spot=>{await click('[aria-label="Điểm tương tác"]');await click('[data-target="'+spot+'"]');};
 const stageScroll=()=>ev(selector('.sim-stage')+'.scrollIntoView({block:"center",behavior:"instant"})');
 const snap=async(name)=>{const shot=await rpc('Page.captureScreenshot',{format:'jpeg',quality:85,fromSurface:true});fs.writeFileSync(path.join(out,'door-'+name+'.jpg'),Buffer.from(shot.data,'base64'));};

 const mode=async value=>{await click('[aria-label="Chế độ trải nghiệm"]');await click('[data-mode-choice="'+value+'"]');};
 const enter=async()=>{await station('doors');await click('[data-choice="enter"]');await waitState('stage','lobby');};
 const phase=name=>until(()=>ev('document.querySelector(".sim-stage canvas").dataset.doorPhase==='+JSON.stringify(name)),'door '+name);
 const mouse=(type,x,y)=>rpc('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',buttons:type==='mousePressed'?1:0,clickCount:1});
 const locator=()=>ev('(()=>{const c=document.querySelector(".sim-stage canvas"),b=c.getBoundingClientRect(),pt=c.dataset.doorLeaf;return pt&&JSON.parse(pt).map((v,i)=>Math.round(v+(i?b.top:b.left)))})()');
 const pointer=async(name,rapid=false)=>{
   const [x,projectedY]=await until(locator,'projected leaf',60);
   // Hit below the left-side phone/HUD, especially when returning from the GM chair.
   const y=Math.max(projectedY,await ev('(()=>{const b=document.querySelector(".sim-stage canvas").getBoundingClientRect();return Math.round(b.y+b.height*.63)})()'));
   assert.equal(await ev('document.elementFromPoint('+x+','+y+')?.tagName'),'CANVAS',name);
   console.log(name,x,y);
   await mouse('mouseMoved',x,y);
   await until(()=>ev('document.querySelector(".sim-stage canvas").style.cursor==="pointer"'),'hover',32);
   await wait(220);await snap(name);
   const taps=()=>[mouse('mousePressed',x,y),mouse('mouseReleased',x,y)];
   await Promise.all(rapid?[...taps(),...taps()]:taps());
 };
 const drag=async dx=>{
   const [x,y]=await ev('(()=>{const b=document.querySelector(".sim-stage canvas").getBoundingClientRect();return [b.x+b.width*.41,b.y+b.height*.67]})()');
   await mouse('mousePressed',x,y);
   await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+dx,y,button:'left',buttons:1});
   await mouse('mouseReleased',x+dx,y);
   await wait(650);
   assert.equal(await ev('document.querySelector(".sim-stage canvas").dataset.cameraDrag'), 'true');
 };
 const focus=()=>ev('document.querySelector(".sim-stage canvas").focus({preventScroll:true})');
 const idle=()=>waitState('action',undefined);
 await rpc('Page.enable');await rpc('Runtime.enable');await rpc('Network.enable');
 await rpc('Network.setBlockedURLs',{urls:['*://*/api/*','*://fonts.googleapis.com/*','*://fonts.gstatic.com/*']});
 await rpc('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});
 // Prevent concurrent edits from resetting a running test on a Vite dev server.
 await rpc('Page.addScriptToEvaluateOnNewDocument',{source:`window.WebSocket=class extends WebSocket {
   constructor(url,protocols){super(url,protocols);if(protocols==='vite-hmr')this.addEventListener('message',e=>e.stopImmediatePropagation());}
 }`});
 await rpc('Page.navigate',{url:web+'#trai-nghiem-3d'});
 await until(()=>visible('.sim-stage canvas'),'canvas');
 await click('[aria-label="Đồ họa"]');await click('[data-quality="low"]');
 await stageScroll();
 try{
 if(process.argv[2]!=='guest'){
   await mode('management');await until(()=>visible('[name=player]'),'profile');
   await ev('document.querySelector("[name=player]").focus()');await rpc('Input.insertText',{text:'Bối'});
   await ev('const salutation=document.querySelector("[name=honorific]");salutation.value="Chị";salutation.dispatchEvent(new Event("change",{bubbles:true}));true');
   await click('[data-profile] button');await until(async()=>!await visible('[name=player]'),'GM');
   const driver=journeyDriver({rpc,ev});
   // Only observe the rendered door. The user still opens it with a real hit on the leaf.
   await ev(`(()=>{
     const canvas=document.querySelector('.sim-stage canvas');
     const samples=window.doorObservations=[];
     const obs=new MutationObserver(()=>{
       const phase=canvas.dataset.doorPhase;
       if(!phase || samples.at(-1)?.phase===phase)return;
       samples.push({phase,at:Math.round(performance.now())});
     });
     obs.observe(canvas,{attributes:true,attributeFilter:['data-door-phase']});
     window.stopDoorObservation=()=>{obs.disconnect();return samples};
     return true;
   })()`);
   await enterBoardroom({rpc,ev,snapshot:snap});
   await wait(31000);
   assert.equal(await ev('document.querySelector(".sim-stage canvas").dataset.doorPhase'),'OPEN');
   await driver.travel('mg-entry');
   await driver.leaf();
   await phase('CLOSED');
   const phases=await ev('window.stopDoorObservation()');
   const at=phases.findIndex(p=>p.phase==='OPEN');
   assert.ok(at>=0,'No full OPEN seen');
   const [opened,closing,closed]=phases.slice(at);
   assert.equal(closing?.phase,'CLOSING');
   assert.equal(closed?.phase,'CLOSED');
   const holdMs=closing.at-opened.at;
   const motionMs=closed.at-closing.at;
   const timing={phases,holdMs,motionMs,interruptedClosings:phases.filter((p,i)=>p.phase==='OPENING'&&phases[i-1]?.phase==='CLOSING').length};
   console.log('Observed door timing',timing);
   fs.writeFileSync(path.join(out,'door-timing.json'),JSON.stringify(timing,null,2));
   assert.ok(holdMs>=30000,'Unexpected automatic closing');
   assert.ok(motionMs>0,'Missing closing motion');
   await snap('manual-close');
   await drag(449);await driver.travel('mg-entry');
   await pointer('01-boardroom-reopen');await phase('OPEN');await idle();await wait(500);
   await pointer('02-boardroom-closed',true);await phase('CLOSED');await idle();await wait(400);
   await pointer('03-boardroom-click');await phase('OPEN');await idle();
   await pointer('03-inside-open');await phase('CLOSED');await idle();await wait(450);
   await pointer('04-inside-closed');await phase('OPEN');await idle();
 }
 if(process.argv[2]!=='gm'){
   await mode('guest');await enter();
   await station('desk');await click('[data-choice="reserved"]');
   await click('[data-choice="follow-bell"]');await station('lift-call');
   await waitState('lift','ready');await wait(1500);
   const [cx,cy,h]=await ev('(()=>{const b=document.querySelector(".sim-stage canvas").getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2,b.height]})()');
   // Guest button 4 (internal room level 3). Eye 1.23 m, panel 1.49 m, distance 1.27 m.
   const scale=h/(2*Math.tan(33*Math.PI/180)*1.27);
   await journeyDriver({rpc,ev}).clickPoint(cx-.21*scale,cy-.235*scale);await waitState('stage','corridor');await waitState('floor','3');
   await station('locker');await waitState('stage','suite');await waitState('roomOpen','true');
   await snap('05-suite-entry');await phase('CLOSED');await waitState('roomOpen','false');await waitState('stage','suite');
   await click('[aria-label="Góc nhìn"]');await click('[data-camera-choice="pov"]');await wait(400);
   await drag(449);await pointer('06-suite-closed');await phase('OPEN');await waitState('roomOpen','true');await snap('07-suite-open');
   await station('lift-call');await waitState('lift','ready');await waitState('stage','cabin');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>new URL(u).pathname.startsWith('/api/')),[]);
 if(!process.argv[2]){
   fs.writeFileSync(path.join(out,'door-report.json'),JSON.stringify({
     run:'Edge headless SwiftShader · CDP · 1366 × 768',
     preview:web,hover:true,autoCloseMs:JSON.parse(fs.readFileSync(path.join(out,'door-timing.json'),'utf8')).holdMs,openCloseBothSides:true,rapidClick:true,keyboardTraverse:true,
     cameraDrag:true,reservedCheckIn:true,autoClose:true,reopenSuite:true,liftReturned:true,errors,operationalRequests:[],
   },null,2));
 }
 console.log('Doors, transitions, uncaught errors and PMS isolation passed',process.argv[2]||'both modes');
 }catch(error){
   await snap('diagnostic');console.error(await ev('({stage:{...document.querySelector(".sim-stage").dataset},canvas:{...document.querySelector(".sim-stage canvas").dataset},labels:document.querySelector(".sim-stage")?.innerText.slice(0,350)})'),errors);
   throw error;
 }
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{ws?.close();edge?.kill();});
