import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
const local=process.argv.includes('--local');
const web=local?'http://127.0.0.1:14602/showcase.html':process.env.SIM_PREVIEW || 'http://127.0.0.1:14677',debug='http://127.0.0.1:14678';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'maisonan-72-')), out=path.resolve('..','docs','maison-an-v8','evidence');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label, attempts=320){let error;for(let i=0;i<attempts;i++){try{const v=await fn();if(v)return v}catch(e){error=e}await wait(125)}throw new Error(label+(error?': '+error.message:''))}
let edge,ws;
async function main(){
 fs.mkdirSync(out,{recursive:true});
 await until(()=>fetch(web).then(r=>r.ok),'preview');
 edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--disable-extensions','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--remote-debugging-port=14678','--user-data-dir='+path.join(dir,'edge'),'about:blank'],{stdio:'ignore',windowsHide:true});
 const target=await until(async()=> (await(await fetch(debug+'/json/list')).json()).find(x=>x.type==='page'),'Edge startup');
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
 let id=0;const pending=new Map(),errors=[],requests=[];
 ws.addEventListener('message',async e=>{
   const msg=JSON.parse(typeof e.data==='string'?e.data:await e.data.text());
   if(msg.method==='Network.requestWillBeSent')requests.push(msg.params.request.url);
   if(msg.method==='Runtime.exceptionThrown'){errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);console.error(errors.at(-1));}
   const job=pending.get(msg.id);if(job){pending.delete(msg.id);msg.error?job.reject(new Error(msg.error.message)):job.resolve(msg.result);}
 });
 const rpc=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 const ev=async(expression)=>{const response=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(response.exceptionDetails)throw new Error(response.exceptionDetails.exception?.description||response.exceptionDetails.text);return response.result.value;};
 const selector=s=>'document.querySelector('+JSON.stringify(s)+')';
 const visible=s=>ev('!!('+selector(s)+'&&'+selector(s)+'.getClientRects().length)');
 const click=async(s)=>{
   try { await until(async()=>await visible(s)&&!await ev(selector(s)+'.disabled'),'find '+s,s.includes('mg-speaker')?800:320); }
   catch(error) { await snap('diagnostic');console.error(await ev('({stage:{...document.querySelector(".sim-stage")?.dataset},canvas:{...document.querySelector(".sim-stage canvas")?.dataset},panel:document.querySelector(".mg-panel")?.innerText})'));throw error; }
   await ev(selector(s)+'.click()');
 };
 const state=(key,value)=>ev(selector('.sim-stage')+'.dataset['+JSON.stringify(key)+']==='+JSON.stringify(value));
 const waitState=(key,value)=>until(()=>state(key,value),key+'='+value);
 const station=async spot=>{await click('[aria-label="Điểm tương tác"]');await click('[data-target="'+spot+'"]');};
 const surface=s=>until(()=>visible('[data-mg-surface="'+s+'"]'),'surface '+s);
 const action=s=>click('[data-sim-action="'+s+'"]');
 const stageScroll=()=>ev(selector('.sim-stage')+'.scrollIntoView({block:"center",behavior:"instant"})');
 const snap=async(name)=>{console.log(name);const shot=await rpc('Page.captureScreenshot',{format:'jpeg',quality:85,fromSurface:true});fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(shot.data,'base64'));};
 const viewport=async(width,height)=>{
   await rpc('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
   await until(()=>ev('innerWidth==='+width+'&&innerHeight==='+height),'viewport');
 };
 const focus=()=>ev(selector('.sim-stage canvas')+'.focus({preventScroll:true})');
 const press=async(key,code,n)=>{await rpc('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:n});await rpc('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:n});};
 const close=async()=>{const key=await ev('document.querySelector(".mg-panel")?.querySelector("header button")?.getAttribute("aria-label")');await click('.mg-panel header button[aria-label="'+key+'"]');};
 const m=async selectorText=>ev(selector(selectorText)+'?.innerText');
 const mode=async value=>{await click('[aria-label="Chế độ trải nghiệm"]');await click('[data-mode-choice="'+value+'"]');};
 const enter=async()=>{await station('doors');await click('[data-choice="enter"]');await waitState('stage','lobby');};
 const currentView=async(key,value)=>{await waitState(key,value);await wait(400);};
 await rpc('Page.enable');await rpc('Runtime.enable');await rpc('Network.enable');
 await rpc('Network.setBlockedURLs',{urls:['*://*/api/*','*://fonts.googleapis.com/*','*://fonts.gstatic.com/*']});
 await rpc('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await rpc('Page.navigate',{url:web+(local?'#trai-nghiem-3d':'/#trai-nghiem-3d')});
 await until(()=>visible('.sim-stage canvas'),'canvas');const loadMs=await ev('Math.round(performance.now())');
 await click('[aria-label="Đồ họa"]');await click('[data-quality="low"]');
 if(local){
   await stageScroll();await mode('management-training');await waitState('mode','management');
   await click('.mg-hud button[aria-label="Điện thoại"]');await surface('phone');
   await click('[data-sim-app=settings]');await click('[data-sim-connect]');
   await until(()=>ev('!document.querySelector("[data-sim-connect]").disabled'),'health');
   await click('[data-sim-app=people]');await click('[data-sim-contact=A19]');
   await until(()=>visible('.mg-phone form input'),'free question');
   await ev('document.querySelector(".mg-phone form input").focus()');
   await rpc('Input.insertText',{text:'Nên tiếp cận phân khúc khách nào để tăng đặt trực tiếp?'});
   const start=Date.now();await click('.mg-phone form button');
   await until(()=>visible('.mg72-model'),'validated Qwen perspective',650);
   const latencyMs=Date.now()-start;
   await ev(selector('.mg72-model')+'.scrollIntoView({block:"center",behavior:"instant"})');await snap('18-local-qwen');
   const bridge=requests.filter(url=>url.startsWith('http://127.0.0.1:4788/'));
   const operations=requests.filter(url=>new URL(url).pathname.startsWith('/api/'));
   assert.deepEqual(operations,[]);assert.deepEqual(errors,[]);assert.ok(bridge.some(u=>u.endsWith('/perspective')));
   const summary={bridge,operations,errors,latencyMs,loadMs};
   fs.writeFileSync(path.join(out,'local-browser.json'),JSON.stringify(summary,null,2));console.log(summary);return;
 }
 await click('[aria-label="Góc nhìn"]');await click('[data-camera-choice="overview"]');
 const cameras=[];
 for(const [w,h] of [[1920,1080],[1440,900],[1366,768],[1280,720],[768,1024],[390,844]]){
   await viewport(w,h);await stageScroll();await wait(480);
   const edge=await until(async()=>{const p=Number(await ev(selector('.sim-stage canvas')+'.dataset.frameEdge'));return p>.5&&p<.9&&p},'camera edge '+w);
   cameras.push({w,h,edge});
   await snap('overview-'+w+'x'+h);
 }
 await viewport(1440,900);await stageScroll();
 await mode('guest');await enter();await wait(550);await snap('01-grand-lobby');
 await station('staff-reader');await until(()=>visible('.sim-access-note'),'guest denied at staff lift');
 await snap('04-guest-denied');await click('.sim-access-note button');
 await station('desk');await click('[data-choice="reserved"]');
 await click('[data-choice="follow-bell"]');await station('lift-call');
 await waitState('lift','ready');assert.ok(await state('staffLift','IDLE'));await snap('02-guest-lift');
 // V8 exposes only Guest / GM. Keep the old campaign checks available for archived builds.
 if(!process.argv.includes('--legacy-training')){
   await click('[aria-label="Chế độ trải nghiệm"]');
   const modes=await ev("Array.from(document.querySelectorAll('[data-mode-choice]'), el=>el.dataset.modeChoice)");
   assert.deepEqual(modes.sort(),['guest','management']);
   await click('[data-mode-choice="management"]');await waitState('mode','management');await waitState('camera','pov');
   await until(()=>visible('[name=player]'),'GM profile');
   await ev("document.querySelector('[name=player]').focus()");
   await rpc('Input.insertText',{text:'Bối'});
   await click('[data-profile] button');await until(()=>visible('.ma-hud'),'GM entered');
   await focus();await press('p','KeyP',80);
   await until(()=>visible('[data-device=phone]'),'phone');
   assert.equal(await visible('[data-sim-select]'),false);
   assert.doesNotMatch(await m('.sim-stage'),/SC0[1-9]|14 ngày|30 ngày|MAISONAN/i);
   await snap('gm-phone');
   await click('.ma-screen [aria-label="Cất điện thoại"]');
   await rpc('Page.reload');await until(()=>visible('.sim-stage canvas'),'reload');
   await mode('management');await until(()=>visible('.ma-hud'),'GM resumed');
   const operationalRequests=requests.filter(url=>new URL(url).pathname.startsWith('/api/')||(/^https?:/.test(url)&&new URL(url).origin!==new URL(web).origin));
   assert.deepEqual(operationalRequests,[]);assert.deepEqual(errors,[]);
   const report={engine:'Edge headless SwiftShader',web,loadMs,cameras,modes,operationalRequests,errors,guestDenied:true,restoredGM:true};
   fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));
   console.log(report);
   return;
 }
 await mode('management-training');await waitState('mode','management');await waitState('camera','pov');
 await enter();await focus();await press('p','KeyP',80);await surface('phone');
 assert.equal(await ev("document.querySelectorAll('[data-sim-select] option').length"),15);
 await click('[data-sim-app=meeting]');await action('invite');
 await until(()=>visible('[data-sim-phase=arriving]'),'invitation sent');
 await ev("Array.from(document.querySelectorAll('.mg-phone button')).filter(b=>b.textContent==='Nhắc').forEach(b=>b.click())");
 await snap('05-phone-invite');await close();
 await mode('guest');await mode('management-training');await until(()=>visible('[data-sim-phase=arriving]'),'restore invitation');await enter();
 await station('staff-reader');await waitState('staffLift','CALLED');await currentView('staffLift','OPEN');
 await snap('06-staff-lift');await click('[data-mg-guide="staff-board"]');await waitState('stage','cabin');
 await click('[data-mg-guide="staff-floor"]');await waitState('floor','6');await currentView('stage','corridor');
 await snap('07-executive-floor');await click('[data-mg-guide="mg-entry"]');await waitState('executiveDoor','true');
 await until(()=>state('action',undefined),'door animation complete');
 await click('[data-mg-guide="mg-room"]');await surface('meeting');await waitState('executiveSeat','true');await snap('08-seated');
 await action('open');await action('round');await until(()=>visible('[data-sim-phase=waiting]'),'round');
 const start=Date.now();await click('[data-sim-speaker=A07]');await action('challenge');
 const challengeMs=Date.now()-start;
 await ev(selector('[data-sim-report=A07]')+'.scrollIntoView({block:"center",behavior:"instant"})');
 await snap('09-challenge');await click('[data-sim-speaker=A65]');await close();await stageScroll();
 await until(()=>ev('document.querySelector(".sim-stage canvas").dataset.executiveAttendees==="12"'),'twelve NPCs',900);
 await snap('10-pov');await click('[data-mg-cinematic]');await waitState('cinematic','0');await wait(900);await snap('11-seats');
 for(let n=1;n<8;n++){
   await click('button[aria-label="Góc tiếp"]');await waitState('cinematic',String(n));
   await until(()=>ev('document.querySelector(".sim-stage canvas").dataset.cinematicPath==="0"'),'camera path '+n);
   if(n===5)await snap('12-led');
 }
 await click('.mg-cinema button:last-child');await until(()=>state('cinematic',undefined),'end tour');
 await waitState('camera','pov');
 const metrics=await ev('({...document.querySelector(".sim-stage canvas").dataset})');
 await station('mg-room');await surface('meeting');
 await ev(selector('[data-sim-choice]')+'.value="bundle";'+selector('[data-sim-choice]')+'.dispatchEvent(new Event("change",{bubbles:true}));true');
 await action('apply');await ev(selector('[data-sim-reason]')+'.focus()');await rpc('Input.insertText',{text:'Chọn gói đôi trong giới hạn sức chứa.'});
 await snap('13-choice');await action('approve');
 await actionStep(1);await actionStep(7);await action('resume-plan');await actionStep(14);
 async function actionStep(n){await click('[data-sim-step="'+n+'"]');await until(()=>visible('[data-sim-day="'+n+'"]'),'day '+n)}
 await close();await stageScroll();await focus();await press('f','KeyF',70);await surface('phone');await click('[data-sim-app=report]');
 await snap('14-report');await viewport(1280,720);await stageScroll();await snap('15-laptop');
 await viewport(390,844);await stageScroll();await click('.ed-language button[lang=en]');
 await until(async()=>/Day 14/.test(await m('[data-sim-summary]')),'English report');
 const mobile=await ev('(()=>{const r=document.querySelector(".mg-panel").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()');assert.equal(mobile,true);await snap('16-mobile-en');
 await click('.ed-language button[lang=vi]');await until(async()=>/Ngày 14/.test(await m('[data-sim-summary]')),'Vietnamese');
 await close();await viewport(1440,900);await mode('guest');await mode('management-training');
 await until(()=>visible('[data-sim-day="14"]'),'re-entry');await snap('17-resume');
 await rpc('Page.navigate',{url:web+'/lobby-3d/'});await wait(1600);await until(()=>visible('.sim-stage canvas'),'direct URL');
 await rpc('Page.reload');await wait(1600);await until(()=>visible('.sim-stage canvas'),'reload');
 await mode('management-training');await until(()=>visible('[data-sim-day="14"]'),'reload persisted');
 const operationalRequests=requests.filter(url=>new URL(url).pathname.startsWith('/api/')||/^https?:/.test(url)&&['localhost','127.0.0.1'].includes(new URL(url).hostname)&&new URL(url).origin!==new URL(web).origin);
 assert.deepEqual(operationalRequests,[]);assert.deepEqual(errors,[]);
 const summary={engine:'Edge headless SwiftShader',web,loadMs,challengeMs,metrics,cameras,day14:true,operationalRequests,errors,mobile,languageSwitch:true,guestDenied:true,staffLift:true,seatedNPCs:12,cinematicShots:8,restoreInvitation:true,reload:true};
 fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(summary,null,2));console.log(summary);
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{ws?.close();edge?.kill();});
