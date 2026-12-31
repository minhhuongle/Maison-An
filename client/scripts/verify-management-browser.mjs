import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
const web='http://127.0.0.1:14677',debug='http://127.0.0.1:14678';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'maisonan-v81-')), out=path.resolve('..','docs','3d-management-v8.1','evidence');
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
   if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);
   const job=pending.get(msg.id);if(job){pending.delete(msg.id);msg.error?job.reject(new Error(msg.error.message)):job.resolve(msg.result);}
 });
 const rpc=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 const ev=async(expression)=>{const response=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(response.exceptionDetails)throw new Error(response.exceptionDetails.exception?.description||response.exceptionDetails.text);return response.result.value;};
 const selector=s=>'document.querySelector('+JSON.stringify(s)+')';
 const visible=s=>ev('!!('+selector(s)+'&&'+selector(s)+'.getClientRects().length)');
 const click=async(s)=>{
   try { await until(async()=>await visible(s)&&!await ev(selector(s)+'.disabled'),'find '+s,s.includes('mg-speaker')?800:320); }
   catch(error) { await snap('diagnostic');console.error(await ev('({stage:{...document.querySelector(".sim-stage").dataset},canvas:{...document.querySelector(".sim-stage canvas").dataset},panel:document.querySelector(".mg-panel")?.innerText})'));throw error; }
   await ev(selector(s)+'.click()');
 };
 const state=(key,value)=>ev(selector('.sim-stage')+'.dataset['+JSON.stringify(key)+']==='+JSON.stringify(value));
 const waitState=(key,value)=>until(()=>state(key,value),key+'='+value);
 const station=async spot=>{await click('[aria-label="Điểm tương tác"]');await click('[data-target="'+spot+'"]');};
 const surface=s=>until(()=>visible('[data-mg-surface="'+s+'"]'),'surface '+s);
 const action=s=>click('[data-mg-action="'+s+'"]');
 const stageScroll=()=>ev(selector('.sim-stage')+'.scrollIntoView({block:"center",behavior:"instant"})');
 const snap=async(name)=>{const shot=await rpc('Page.captureScreenshot',{format:'jpeg',quality:85,fromSurface:true});fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(shot.data,'base64'));};
 const captureStart=()=>ev('(()=>{const c=document.querySelector(".sim-stage canvas"),parts=[];const recorder=new MediaRecorder(c.captureStream(15),{videoBitsPerSecond:550000});recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};recorder.start(500);window.v8Capture={recorder,parts};return true;})()');
 const captureStop=async name=>{
   const value=await ev('new Promise(resolve=>{const capture=window.v8Capture;capture.recorder.onstop=()=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(",")[1]);reader.readAsDataURL(new Blob(capture.parts,{type:capture.recorder.mimeType}));};capture.recorder.stop();})');
   fs.writeFileSync(path.join(out,name+'.webm'),Buffer.from(value,'base64'));
 };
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
 await rpc('Page.navigate',{url:web+'/#trai-nghiem-3d'});
 await until(()=>visible('.sim-stage canvas'),'canvas');
 await click('[aria-label="Đồ họa"]');await click('[data-quality="low"]');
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
 await mode('management-legacy');await waitState('mode','management');await waitState('camera','pov');
 await enter();
 await focus();await press('f','KeyF',70);await surface('phone');
 await press('f','KeyF',70);await until(async()=>!await visible('.mg-phone'),'F closes phone');
 await press('f','KeyF',70);await surface('phone');
 async function sendMessage(text){await ev('document.querySelector(".mg-phone form input").focus()');await rpc('Input.insertText',{text});await click('.mg-phone form button');}
 await sendMessage('Ban điều hành cần xem lại doanh thu.');
 await until(async()=>/Đã đọc/.test(await m('.mg-phone')),'group chat delivered');
 await sendMessage('Mời các trưởng bộ phận họp lúc 09:15.');
 await until(async()=>/Đã xác nhận/.test(await m('.mg-phone')) && /09:15/.test(await m('.mg-phone')),'attendees confirmed and 09:15 parsed');
 await snap('13-phone-invitation');await close();
 await captureStart();
 await station('staff-reader');await waitState('staffLift','CALLED');await snap('05-card-swipe');
 await currentView('staffLift','OPEN');await snap('03-staff-lift');
 await click('[data-mg-guide="staff-board"]');await waitState('stage','cabin');
 await click('[data-mg-guide="staff-floor"]');await waitState('floor','6');await currentView('stage','corridor');
 await snap('06-executive-lift-lobby');
 await click('[data-mg-guide="mg-entry"]');await waitState('executiveDoor','true');await snap('08-boardroom-entry');
 await until(()=>state('action',undefined),'door animation complete');
 await snap('07-executive-corridor');
 await click('[data-mg-guide="mg-room"]');await surface('meeting');await snap('11-gm-seated');
 await captureStop('executive-floor-walkthrough');
 await action('meeting-start');
 await captureStart();
 await click('[data-mg-speaker="SIM-H6"]');await waitState('ledSlide','3');await snap('15-finance-manager');
 await click('[data-mg-speaker="SIM-H9"]');await waitState('ledSlide','11');await snap('16-brand-response');
 await click('[data-mg-speaker="SIM-H8"]');await waitState('ledSlide','8');await snap('16b-marketing-manager');
 await click('[data-mg-speaker="SIM-H3"]');await click('[data-mg-speaker="SIM-H10"]');
 await until(()=>ev('document.querySelector(".sim-stage canvas").dataset.executiveAttendees==="12"'),'all department heads seated',800);
 await captureStop('executive-meeting-demo');
 await close();
 await click('[data-mg-cinematic]');await waitState('cinematic','0');await wait(900);await snap('09-boardroom-establishing');
 await captureStart();
 for(let shot=1;shot<8;shot++){
   await click('button[aria-label="Góc tiếp"]');await waitState('cinematic',String(shot));
   await until(()=>ev('document.querySelector(".sim-stage canvas").dataset.cinematicPath==="0"'),'camera path '+shot);
   if(shot===3)await snap('14-npc-seating');
   if(shot===5)await snap('17-led');
   if(shot===6)await snap('18-desk-documents');
 }
 await captureStop('camera-collision-test');
 await click('.mg-cinema button:last-child');await until(()=>state('cinematic',undefined),'return from cinematic');
 await waitState('camera','pov');
 await captureStart();
 await station('mg-desk');await surface('laptop');await snap('12-gm-laptop');await close();
 await station('mg-document');await surface('document');await snap('18b-document-pages');await close();
 await station('mg-room');await surface('meeting');
 await action('open-lumi');await surface('phone');await click('[data-mg-app="lumi"]');
 await click('.mg-phone .mg-stack > button:nth-of-type(2)');
 await until(async()=>/70,59/.test(await m('.mg-history')),'break-even result');await close();
 await station('mg-room');await surface('meeting');await action('meeting-plan');await surface('laptop');
 const budget=await ev('Number(document.querySelector(".mg-budget input").value)');
 await ev('document.querySelector(".mg-budget input").focus();document.querySelector(".mg-budget input").select()');
 await rpc('Input.insertText',{text:String(budget+10)});
 await until(()=>ev('Number(document.querySelector(".mg-budget input").value)==='+String(budget+10)),'budget input');
 assert.ok(await visible('button[data-mg-action="approve"]:not(:disabled)'));
 await snap('19-approve-budget');await action('approve');await until(()=>visible('.mg-panel[data-sc01="running"]'),'explicit approval');
 await snap('20-meeting-minutes');
 await close();await focus();await rpc('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
 await until(()=>state('executiveSeat','false'),'GM stands');await rpc('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
 await snap('10-gm-standing');await captureStop('management-first-person');
 await station('mg-desk');await surface('laptop');await action('review-next');
 await until(()=>visible('[data-mg-review="15"]'),'Day 15 review');await snap('21-day15');
 await action('continue');await action('review-next');await until(()=>visible('[data-mg-review="30"]'),'Day 30 review');await snap('22-day30');
 await waitState('camera','pov');await close();
 const performance=await ev('new Promise(resolve=>{let last;const frame=[];function mark(now){if(last===undefined)last=now;frame.push(now-last);last=now;if(frame.slice(1).reduce((a,b)=>a+b,0)<2600){requestAnimationFrame(mark);return}const can=document.querySelector(".sim-stage canvas");const samples=frame.slice(1).sort((a,b)=>a-b);resolve({p50:samples[Math.floor(samples.length*.5)],frames:samples.length,fps:can.dataset.renderFps,drawCalls:can.dataset.drawCalls,triangles:can.dataset.triangles})}requestAnimationFrame(mark)})');
 await viewport(390,844);await stageScroll();await click('.mg-hud button[aria-label="Điện thoại"]');await surface('phone');
 await click('.ed-language button[lang=en]');
 await until(async()=>/Calendar/.test(await m('.mg-phone')),'live English translation');
 assert.ok(await visible('.mg-panel[data-day="30"]'));
 await click('.ed-language button[lang=vi]');
 await until(async()=>/Lịch/.test(await m('.mg-phone')),'restored Vietnamese');
 const mobile=await ev('(()=>{const r=document.querySelector(".mg-panel").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()');assert.equal(mobile,true);await snap('23-mobile-phone');
 const operationalRequests=requests.filter(url=>new URL(url).pathname.startsWith('/api/'));
 assert.deepEqual(operationalRequests,[]);assert.deepEqual(errors,[]);
 const summary={run:'Edge headless ANGLE SwiftShader, standalone Vite preview; operational API blocked',cameras,day30:true,operationalRequests,errors,performance,mobile,groupChat:true,languageSwitchPreservesDay:true,guestDenied:true,staffLift:true,seatedNPCs:12,cinematicShots:8,document:true,budgetEdited:true};
 fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(summary,null,2));
 console.log(JSON.stringify(summary));
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{ws?.close();edge?.kill();});
