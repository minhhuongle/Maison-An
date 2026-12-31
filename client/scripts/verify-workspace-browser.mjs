import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {enterBoardroom,journeyDriver} from './v5-journey.mjs';
const local=process.argv.includes('--local');
const web=local?'http://127.0.0.1:14602/showcase.html':process.env.SIM_PREVIEW || 'http://127.0.0.1:14677',debug='http://127.0.0.1:14678';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'maison-v5-')), out=path.resolve('..','docs','maison-an-v8','evidence');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label, attempts=320){let error;for(let i=0;i<attempts;i++){try{const v=await fn();if(v)return v}catch(e){error=e}await wait(125)}throw new Error(label+(error?': '+error.message:''))}
let edge,ws;
async function main(){
 fs.mkdirSync(out,{recursive:true});
 await until(()=>fetch(process.argv.includes('--pages')?web+'/':web).then(r=>r.ok),'preview');
 edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--disable-extensions','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--remote-debugging-port=14678','--user-data-dir='+path.join(dir,'edge'),'about:blank'],{stdio:'ignore',windowsHide:true});
 const target=await until(async()=> (await(await fetch(debug+'/json/list')).json()).find(x=>x.type==='page'),'Edge startup');
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
 let id=0;const pending=new Map(),errors=[],requests=[],perspectives=[];
 ws.addEventListener('message',async e=>{
   const msg=JSON.parse(typeof e.data==='string'?e.data:await e.data.text());
   if(local&&msg.method==='Network.responseReceived'&&msg.params.response.url.endsWith('/health'))console.log('Bridge health HTTP',msg.params.response.status);
   if(local&&msg.method==='Network.responseReceived'&&msg.params.response.url.endsWith('/perspective')&&msg.params.type==='Fetch'){
     perspectives.push(msg.params.response.status);console.log('Perspective HTTP',msg.params.response.status);
   }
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
   catch(error) { await snap('v3-diagnostic');console.error(await ev('({stage:{...document.querySelector(".sim-stage")?.dataset},canvas:{...document.querySelector(".sim-stage canvas")?.dataset},panel:document.querySelector(".lx")?.innerText})'));throw error; }
   await ev(selector(s)+'.click()');
 };
 const state=(key,value)=>ev(selector('.sim-stage')+'.dataset['+JSON.stringify(key)+']==='+JSON.stringify(value));
 const waitState=(key,value)=>until(()=>state(key,value),key+'='+value);
 const station=async spot=>{await click('[aria-label="Điểm tương tác"]');await click('[data-target="'+spot+'"]');};
 const surface=s=>until(()=>visible('[data-mg-surface="'+s+'"]'),'surface '+s);
 const action=s=>click('[data-sim-action="'+s+'"]');
 const stageScroll=()=>ev(selector('.sim-stage')+'.scrollIntoView({block:"center",behavior:"instant"})');
 const snap=async(name)=>{console.log(name);await wait(350);const shot=await rpc('Page.captureScreenshot',{format:'jpeg',quality:85,fromSurface:true});fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(shot.data,'base64'));};
 const viewport=async(width,height)=>{
   await rpc('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
   await until(()=>ev('innerWidth==='+width+'&&innerHeight==='+height),'viewport');
 };
 const focus=()=>ev(selector('.sim-stage canvas')+'.focus({preventScroll:true})');
 const press=async(key,code,n)=>{await rpc('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:n});await rpc('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:n});};
 const close=async()=>{const key=await ev('document.querySelector(".lx")?.querySelector("header button")?.getAttribute("aria-label")');await click('.mg-panel header button[aria-label="'+key+'"]');};
 const m=async selectorText=>ev(selector(selectorText)+'?.innerText');
 const mode=async value=>{await click('[aria-label="Chế độ trải nghiệm"]');await click('[data-mode-choice="'+value+'"]');};
 const enter=async()=>{await station('doors');await click('[data-choice="enter"]');await waitState('stage','lobby');};
 const currentView=async(key,value)=>{await waitState(key,value);await wait(400);};
 await rpc('Page.enable');await rpc('Runtime.enable');await rpc('Network.enable');
 const blocked=['*://*/api/*','*://fonts.googleapis.com/*','*://fonts.gstatic.com/*'];
 await rpc('Network.setBlockedURLs',{urls:blocked});
 await rpc('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 const speechTest=process.argv.includes('--voice-fixture');
 if(speechTest){
   await rpc('Page.addScriptToEvaluateOnNewDocument',{source:`
    // No microphone access. Exercise denial, a repeated final event and a missing voice.
    window.confirm=()=>{throw Error('Unexpected site permission dialog')};
    let tries=0;
    window.SpeechRecognition=class {
      start(){this.onstart();if(++tries===1){this.onerror({error:'not-allowed'});this.onend();return;}
        if(tries===2)setTimeout(()=>{
          const r=[{transcript:'Báo cáo doanh thu tuần này'}];r.isFinal=true;
          this.onresult({results:[r]});this.onresult({results:[r]});this.onend();
        },500);
      }
      stop(){this.onend()}
      abort(){}
    };
    speechSynthesis.getVoices=()=>[];
   `});
 }
 if(process.argv.includes('--pages')){
   const observations=[];
   for(const suffix of ['/lobby-3d/','/#trai-nghiem-3d']){
     await rpc('Page.navigate',{url:web+suffix});
     await wait(1000);
     await until(()=>visible('.sim-stage canvas'),'direct '+suffix);
     await rpc('Page.reload');await wait(1300);
     await until(()=>visible('.sim-stage canvas'),'reload '+suffix);
     await stageScroll();
     await click('[aria-label="Đồ họa"]');await click('[data-quality="low"]');
     await mode('management');await until(()=>visible('[data-profile]'),'management');
     const shown=await m('.sim-stage');
     assert.match(shown,/Aurelia Grand Saigon/);assert.doesNotMatch(shown,/luxora|SC0[1-9]/i);
     const result=await ev('({page:location.pathname,assets:performance.getEntriesByType("resource").filter(e=>e.name.includes("/assets/")).length,heap:performance.memory?.usedJSHeapSize})');
     assert.ok(result.assets>0);observations.push(result);
     await snap('pages-'+observations.length);
   }
   const external=requests.filter(u=>/^https?:/.test(u)&&new URL(u).origin!==new URL(web).origin&&['localhost','127.0.0.1'].includes(new URL(u).hostname)||u.includes('/api/'));
   assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
   fs.writeFileSync(path.join(out,'pages.json'),JSON.stringify({observations,external,errors},null,2));
   console.log(observations);return;
 }
 await rpc('Page.navigate',{url:web+(local?'#trai-nghiem-3d':'/#trai-nghiem-3d')});
 await until(()=>visible('.sim-stage canvas'),'canvas');const loadMs=await ev('Math.round(performance.now())');
 await click('[aria-label="Đồ họa"]');await click('[data-quality="low"]');
 const put=async(s,value)=>{
   await ev(selector(s)+'.focus();'+selector(s)+'.select()');
   await rpc('Input.insertText',{text:value});
 };
 const choose=async(s,v)=>ev(selector(s)+'.value='+JSON.stringify(v)+';'+selector(s)+'.dispatchEvent(new Event("change",{bubbles:true}));true');
 const command=async text=>{await put('[name=command]',text);await click('.lx-compose button[type=submit]');console.log('sent',text);};
 const app=name=>click('[data-app="'+name+'"]');
 const device=kind=>until(()=>visible('[data-device="'+kind+'"]'),'open '+kind);
 const center=s=>ev('(()=>{const r='+selector(s)+'.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
 const opened=name=>until(()=>visible('[data-window="'+name+'"]'),'active '+name);
 const exit=()=>click('[data-exit]');
 const within=async()=>ev('(()=>{const n=document.querySelector("[data-device]"),r=n.getBoundingClientRect(),b=document.querySelector(".sim-stage").getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1&&n.scrollWidth<=n.clientWidth+1})()');
 const findText=async(s,txt)=>{try{await until(async()=>String(await m(s)).includes(txt),txt,50);}catch(e){console.log(await m('.lx'));throw e;}};
 const phone=async()=>{await focus();await press('p','KeyP',80);await device('phone');};
 const title=async()=>{await mode('management');await waitState('mode','management');await waitState('camera','pov');await stageScroll();};
 await title();await until(()=>visible('[data-profile]'),'onboarding');
 const physical=journeyDriver({rpc,ev});
 const compose=async(text)=>{
   await put('[name=player]','');
   await rpc('Input.imeSetComposition',{text,selectionStart:text.length,selectionEnd:text.length});
   await press('Enter','Enter',13);
   assert.ok(await visible('[data-profile]'));
   await rpc('Input.insertText',{text});
   assert.ok(await ev('document.activeElement.name==="player"&&document.activeElement.value==='+JSON.stringify(text)));
 };
 for(const name of ['Nguyễn Vũ Yến Nhi','Lê Minh Hương','Bối'])await compose(name);
 await choose('[name=honorific]','Chị');await snap('01-onboarding');
 // Keep the full pre-opening window even on software rendering. The default 08:55 is covered by v7_ui.
 await ev('(()=>{const t=document.querySelector(".lx-welcome input[type=time]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(t,"08:25");t.dispatchEvent(new Event("input",{bubbles:true}));return t.value})()');
 await physical.click('[data-profile] button');await until(()=>visible('.ma-hud'),'clock');
 const saved=()=>ev("JSON.parse(localStorage.getItem('maisonan.simulation.free.v3'))");
 assert.equal((await saved()).profile.name,'Bối');
 const phoneSend=async text=>{await put('.ma-screen form input',text);await physical.click('.ma-screen [aria-label="Gửi"]');};
 const closePhone=()=>physical.click('.ma-screen [aria-label="Cất điện thoại"]');
 const desktop=async()=>{await station('mg-desk');await device('desktop');};
 assert.doesNotMatch(await m('.sim-stage'),/SC0[1-9]|14 ngày|30 ngày|MAISONAN/i);
 await phone();await snap('phone-home');
 await physical.click('.ma-apps button');await findText('.ma-screen','Nhân viên Aurelia');
 await physical.click('.ma-screen .ma-line');
 await phoneSend('Mời CFO và Marketing bàn doanh thu thấp');await findText('.ma-screen','09:00');assert.equal((await saved()).meetings.length,0);
 await phoneSend('Mời CFO và Marketing lên họp lúc 09:00');
 await findText('.ma-screen','Mời họp');assert.doesNotMatch(await m('.ma-screen'),/triệu/);
 await snap('02-command');await closePhone();await stageScroll();
 const slider=await center('.ma-hud input[type=range]');
 await physical.clickPoint(slider.x,slider.y);
 await until(async()=>(await saved()).business.now%1440>=540,'clock crossed meeting');
 const telemetry=()=>ev('({...document.querySelector(".sim-stage canvas").dataset})');
 let walking;
 await enterBoardroom({rpc,ev,snapshot:async name=>{
   const d=await telemetry();if(+d.executiveCarriedLaptops>0)walking=d;
   await snap('journey-'+name);
 }});
 const seated=await until(async()=>{const d=await telemetry();if(+d.executiveCarriedLaptops>0)walking=d;return +d.executiveDeskLaptops===2&&d},'2 desk laptops',800)
   .catch(async error=>{console.log(await telemetry());await snap('seating-diagnostic');throw error;});
 await click('.ma-hud [aria-label="Ra lệnh"]');
 await until(()=>visible('.ma-hud [aria-label="Mic tiếng Việt"]'),'command mic');
 if(speechTest){
   const mic='.ma-hud [aria-label="Mic tiếng Việt"]';
   await click(mic);await findText('.ma-hud','Micro bị từ chối');
   await click(mic);
   const turns=async()=>(await saved()).messages.filter(m=>m.from==='A02'&&m.body==='Báo cáo doanh thu tuần này');
   await until(async()=>(await turns()).length===1,'final transcript from the mic');
   await wait(800);assert.equal((await turns()).length,1);
   if(await visible(mic+'[aria-pressed=true]'))await click(mic);
   await ev('Array.from(document.querySelectorAll(".ma-commands button")).find(b=>b.textContent==="Ngắt lời")?.click()');
   await until(async()=>!(await m('.ma-commands')).includes('Ngắt lời'),'interrupted');
   console.log('Speech fixture PASS. Denied, retry, repeated final consumed once. No hardware.');
 }
 await click('.ma-commands button');
 if(process.argv.includes('--stock')){
   // Standalone PA01 operator test. Only read the UI, never mutate the store.
   const sheet='[data-window=bi] details.lx-sheet';
   const openStock=async()=>{
     await desktop();await app('bi');await opened('bi');
     await physical.click(sheet+' summary');
     await until(()=>visible('[aria-label="Đêm lưu trú"]'),'inventory opened');
   };
   const use=async label=>{
     const btn=await ev('Array.from('+selector(sheet)+'.querySelectorAll("button")).find(b=>b.innerText.trim()==='+JSON.stringify(label)+'&&!b.disabled)?.outerHTML');
     assert.ok(btn,'Action available '+label);
     const at=await ev('(()=>{const b=Array.from('+selector(sheet)+'.querySelectorAll("button")).find(b=>b.innerText.trim()==='+JSON.stringify(label)+');b.scrollIntoView({block:"center",behavior:"instant"});const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()');
     await physical.clickPoint(...at);
   };
   const evidence=[];
   const observe=async expected=>{await findText(sheet,expected);evidence.push((await m(sheet+' strong')).trim());};
   await openStock();await observe('11/22');
   const initial=await m(sheet);
   for(const metric of ['50%','22.000.000','ADR 2.000.000','RevPAR 1.000.000'])assert.ok(initial.includes(metric),metric);
   await snap('pa01-stock');
   await use('Hủy đặt phòng');await observe('11/22');await use('Bỏ qua');await observe('11/22');
   await use('Hủy đặt phòng');await use('Xác nhận');await observe('10/22');
   await use('Bảo trì');await use('Xác nhận');await observe('10/21');
   await choose('[aria-label="Đêm lưu trú"]','1');await observe('0/24');
   await choose('[aria-label="Đêm lưu trú"]','0');await observe('10/21');await exit();
   await rpc('Page.reload');await wait(1400);await until(()=>visible('.sim-stage canvas'),'reload PA01');
   await title();await until(()=>visible('.ma-hud'),'GM resumed');await enterBoardroom({rpc,ev});await openStock();await observe('10/21');
   await snap('pa01-reloaded');
   const forbidden=requests.filter(u=>new URL(u).pathname.startsWith('/api/')||(/^https?:/.test(u)&&new URL(u).origin!==new URL(web).origin));
   assert.deepEqual(errors,[]);assert.deepEqual(forbidden,[]);
   fs.writeFileSync(path.join(out,'stock-browser.json'),JSON.stringify({evidence,errors,forbidden},null,2));
   console.log('PASS PA01 UI',evidence);return;
 }
 await desktop();await app('chat');
 await command('Doanh thu quý trước giảm ở đâu?');await snap('boardroom-report');
 await app('meeting');await findText('[data-window]','Đang họp');
 await findText('[data-window]','Tải biên bản');
 await ev('Array.from(document.querySelectorAll("[data-window] button")).find(b=>b.textContent==="Bản đầy đủ").click()');
 await findText('[data-window]','Diễn biến cuộc họp');
 await rpc('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
 await ev('Array.from(document.querySelectorAll("[data-window] button")).find(b=>b.textContent==="Tải biên bản").click()');
 const file=await until(()=>fs.readdirSync(dir).find(f=>/^Bien-ban-Aurelia-\d+\.txt$/.test(f)),'actual report download');
 const report=fs.readFileSync(path.join(dir,file),'utf8');
 for(const part of ['Diễn biến cuộc họp','Báo cáo điều hành · Sổ ngày đã chốt','Doanh thu quý trước giảm ở đâu?', 'Ngân sách toàn khách sạn','Quyết định','Căn cứ · '])assert.ok(report.includes(part),part);
 console.log('PASS downloaded minutes',Buffer.byteLength(report),'bytes, speaker, source, budget, decisions and A72 review');
 await exit();
 if(local){
   await viewport(900,680);await stageScroll();
   await desktop();await app('settings');
   for(let i=0;i<3;i++){
     await click('[data-ai]');await until(()=>ev('!document.querySelector("[data-ai]").disabled'),'bridge health');
     if((await m('[data-ai]')).includes('Ngắt kết nối'))break;
     await wait(900);
   }
   await findText('.lx','Ngắt kết nối');await app('chat');
   // Hold just the first read so a fast model cannot race the operator's cancel.
   const endpoint='*://127.0.0.1:4788/perspective';
   await rpc('Fetch.enable',{patterns:[{urlPattern:endpoint}]});
   try {
     await command('A07 báo cáo rủi ro thanh khoản');
     await until(()=>visible('.lx-compose button[role=status]'),'model pending',60);
     await click('.lx-compose button[role=status]');
     await until(async()=>!await visible('.lx-compose button[role=status]'),'cancelled');
   } catch(error) {
     console.log(await m('[data-window]'), requests.filter(u=>u.startsWith('http://127.0.0.1:4788/')));
     throw error;
   } finally {await rpc('Fetch.disable');}
   await command('Bếp trưởng đủ nguyên liệu cho 80 suất không?');
   await findText('[data-window]','36 kg');
   await rpc('Network.setBlockedURLs',{urls:[...blocked,endpoint]});
   await command('A19 đề xuất chiến dịch tiếp cận khách đặt trực tiếp với ngân sách 30 triệu');
   await findText('[data-window]','Dự phòng');await snap('12-offline');
   await rpc('Network.setBlockedURLs',{urls:blocked});
   await click('.lx-compose > button[type=button]:not([role])');
   await until(async()=>!await visible('.lx-compose button[role=status]'),'retry complete',740);
   await until(async()=>/Qwen3|Dự phòng/.test(await m('[data-window]')),'real provider returned',740);
   const text=await m('[data-window]');const model=text.includes('Qwen3');
   await ev('Array.from(document.querySelectorAll("[data-window] small,[data-window] b")).findLast(n=>n.textContent.includes("Qwen3"))?.scrollIntoView({block:"center",behavior:"instant"})');
   await snap('12-local-provider');
   assert.deepEqual(errors,[]);assert.equal(requests.filter(u=>new URL(u).pathname.startsWith('/api/')).length,0);
   assert.equal(model,true,'Qwen3 unavailable after retry');
   assert.ok(perspectives.includes(200),'Missing model response');
   const result={model,abort:true,offline:true,retry:true,errors,perspectives,bridgeRequests:requests.filter(u=>u.startsWith('http://127.0.0.1:4788/')).length};
   fs.writeFileSync(path.join(out,'provider.json'),JSON.stringify(result,null,2));console.log(result);return;
 }
 await phone();await physical.click('.ma-apps [aria-label="Danh bạ"]');
 await until(()=>ev('document.querySelectorAll(".ma-screen .ma-line").length===64'),'human contacts only');
 await put('.ma-screen [type=search]','bep truong');await physical.click('.ma-line button');await put('.ma-screen form input','nhap ');
 await press('p','KeyP',80);assert.ok(await visible('.ma-screen form'));
 await phoneSend('Bếp trưởng ơi, đủ nguyên liệu cho 80 suất trà chiều không?');
 await findText('.ma-screen','36 kg');await snap('03-phone');
 // The chef works the evening shift. Verify the off-duty result first, then dial the secretary.
 await physical.click('.ma-screen [aria-label="Gọi"]');
 await findText('.ma-screen','Ngoài ca');
 await closePhone();await phone();
 await physical.click('.ma-apps [aria-label="Danh bạ"]');
 await physical.click('[aria-label="Gọi Phạm Hoài Chi"]');
 await until(()=>visible('.ma-call[data-state=active]'),'answered');
 await physical.click('.ma-call [aria-label="Nhập chữ"]');
 await put('.ma-call input','Tổng kết quý vừa rồi');await physical.click('.ma-call form button');
 await findText('.ma-call','Quý trước');
 await physical.click('.ma-screen [aria-label="Kết thúc"]');await findText('.ma-screen','Đã kết thúc');
 await closePhone();await desktop();await app('chat');await command('Giảm giá 15%');await command('10% thay cho 15%');
 await until(()=>visible('[data-proposal=discount]'),'discount');
 await exit();await desktop();
 await stageScroll();await wait(500);
 const start=await center('.lx-desktop header b');
 await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',...start});
 console.log('Drag',start,await ev('document.elementFromPoint('+start.x+','+start.y+').tagName'));
 await rpc('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...start});
 for(const d of [10,40,90]){
   await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:start.x+d,y:start.y+d/2});
   await wait(100);
 }
 await rpc('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',x:start.x+110,y:start.y+70});
 console.log('Dragged',await center('.lx-desktop header b'),await ev('document.querySelector(".lx-desktop").style.transform'));
 await until(async()=>Math.abs((await center('.lx-desktop header b')).x-start.x)>1,'window dragged',30);
 assert.ok(await within());await click('[aria-label="Thu gọn"]');await findText('[data-window]','Mở lại');
 await click('[aria-label="Đổi kích thước"]');await until(()=>visible('[data-full=true]'),'expanded');assert.ok(await within());
 await click('[aria-label="Đổi kích thước"]');
 await app('finance');await findText('[data-proposal]','10%');await put('[name=note]','Thử mức giá trước khi mở rộng');await snap('04-finance');
 await click('[data-sign]');await findText('[data-window]','Đã duyệt');await app('bi');
 await findText('[data-metric=revpar]','1,08');await choose('[aria-label="Kỳ báo cáo"]','30');await findText('[data-metric=revenue]','1.296');
 await snap('05-bi');await click('[data-window=bi] button.lx-primary');await opened('mail');await click('[data-mail=A69]');
 await findText('[data-window]','chị Bối');await snap('06-mail');await app('meeting');await findText('[data-window]','Đã duyệt');
 await snap('07-minutes');
 await app('chat');await command('Đề xuất TikTok Facebook MoMo 50 triệu');
 await command('Giảm còn 30 triệu, chị chỉ muốn xem thử, chưa duyệt');
 await app('execution');await snap('proposal');
 await click('[data-v5-review]');await put('[name=businessReason]','Thử nghiệm giới hạn trong ngân sách');
 await click('[data-v5-sign]');await until(()=>visible('[data-v5-task]'),'tasks');await snap('approved');
 await click('[data-v5-day]');await click('[data-v5-day]');await snap('tasks');
 await app('meeting');
 const bounds=[];
 for(const [w,h] of [[1920,1080],[1366,768],[844,390],[390,844]]){
  await viewport(w,h);await stageScroll();await wait(550);bounds.push({w,h,ok:await within()});await snap('desktop-'+w);
 }
 assert.ok(bounds.every(b=>b.ok));
 await exit();await stageScroll();
 await rpc('Emulation.setTouchEmulationEnabled',{enabled:true});
 await click('.ma-hud [aria-label="Túi đồ"]');
 // Opening the bag wraps the dock on a narrow screen. Wait for the new row,
 // then tap the actual inventory item, not the separate keyboard shortcut.
 const item='.ma-hud [aria-label="Túi đồ"][aria-expanded="true"] + button';
 await until(()=>visible(item),'phone in bag');
 assert.equal(await m(item),'Điện thoại');
 await ev(selector(item)+'.scrollIntoView({block:"nearest",behavior:"instant"})');
 await ev('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
 const touch=await center(item);
 assert.ok(await ev(selector(item)+'.contains(document.elementFromPoint('+touch.x+','+touch.y+'))'),'bag touch target covered');
 await rpc('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});
 await rpc('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await device('phone');await rpc('Emulation.setTouchEmulationEnabled',{enabled:false});
 assert.ok(await ev('(()=>{const r=document.querySelector("[data-device]").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1})()'));
 await snap('phone-touch');await closePhone();await desktop();await app('settings');await put('[name=player]','Lan');await choose('[name=honorific]','Chị');
 await click('[data-profile] button');await app('chat');await findText('[data-window]','chị Lan');await snap('08-mobile');
 await exit();await viewport(1440,900);await stageScroll();
 await physical.travel('mg-room');await device('desktop');await exit();
 await click('[data-mg-cinematic]');await waitState('cinematic','0');await wait(1200);await snap('10-boardroom');
 await click('.mg-cinema button:last-child');await station('mg-desk');await device('desktop');await opened('bi');await snap('11-laptop');
 await exit();await rpc('Page.reload');await wait(1400);await until(()=>visible('.sim-stage canvas'),'reload');
 await title();await until(()=>visible('.ma-hud'),'resume clock');assert.equal((await saved()).profile.name,'Lan');assert.equal((await saved()).ops.version,2);
 await enterBoardroom({rpc,ev});await desktop();await app('execution');await until(()=>visible('[data-v5-task]'),'restored tasks');await snap('restored');
 await app('settings');await click('[data-new-session]');await click('[data-confirm-reset]');
 await until(()=>visible('.lx-welcome'),'clean profile');
 assert.equal(await ev('localStorage.getItem("maisonan.simulation.free.v3")'),null);
 const forbidden=requests.filter(u=>new URL(u).pathname.startsWith('/api/')||/^https?:/.test(u)&&['localhost','127.0.0.1'].includes(new URL(u).hostname)&&new URL(u).origin!==new URL(web).origin);
 assert.deepEqual(forbidden,[]);assert.deepEqual(errors,[]);
 const result={loadMs,walking,seated,bounds,forbidden,errors,speechFixture:speechTest,checks:['onboarding','chat','phone P','call','meeting','drag','minimize','maximize','touch','approval','finance','mail','BI','minutes','laptop','reload','new session']};
 fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(result,null,2));console.log(result);
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{ws?.close();edge?.kill();});
