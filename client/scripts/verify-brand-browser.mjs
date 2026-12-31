// Render real public pages in isolated Edge. Auth discovery is intercepted with anonymous fixtures.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
const before=process.argv.includes('--before');
const phase=before?'before':'after';
const base='http://127.0.0.1:'+(before?'14759':process.env.BRAND_TEST_PORT||'14602');
const out=path.resolve('../docs/maison-an-v7/brand');
fs.mkdirSync(out,{recursive:true});
const edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',[
 '--headless=new','--no-first-run','--disable-background-networking','--disable-extensions','--remote-debugging-port=14758',
 '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
 '--user-data-dir='+fs.mkdtempSync(path.join(os.tmpdir(),'brand-check-')),'about:blank'
],{stdio:'ignore',windowsHide:true});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,what){for(let i=0;i<100;i++){try{const res=await fn();if(res)return res;}catch{}await delay(220);}throw new Error(what)}
let ws;
try{
 const page=await until(async()=>(await(await fetch('http://127.0.0.1:14758/json/list')).json()).find(p=>p.type==='page'),'startup');
 ws=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise(resolve=>ws.onopen=resolve);
 let seq=0,hook;
 const jobs=new Map(),output=[],errors=[];
 const rpc=(method,params={})=>new Promise((resolve,reject)=>{jobs.set(++seq,{resolve,reject});ws.send(JSON.stringify({id:seq,method,params}));});
 ws.onmessage=async event=>{
  const {id,method,params,result,error}=JSON.parse(typeof event.data==='string'?event.data:await event.data.text());
  if(method==='Runtime.exceptionThrown')errors.push(params.exceptionDetails.text);
  if(method==='Fetch.requestPaused'){
   const p=new URL(params.request.url).pathname;
   const body=p.endsWith('/status')?{requiresSetup:true,requiresSetupCode:false}:p==='/api/auth/me'?{error:'Unauthenticated'}:null;
   await rpc('Fetch.fulfillRequest',{requestId:params.requestId,responseCode:p==='/api/auth/me'?401:200,
    responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:base},{name:'Access-Control-Allow-Credentials',value:'true'},{name:'Access-Control-Allow-Headers',value:'Content-Type,X-MaisonAn-Request'}],
    body:Buffer.from(JSON.stringify(body)).toString('base64')});
  }
  if(jobs.has(id)){const j=jobs.get(id);jobs.delete(id);if(error)j.reject(error);else j.resolve(result);}
 };
 await rpc('Page.enable');await rpc('Runtime.enable');await rpc('Network.enable');
 await rpc('Fetch.enable',{patterns:[{urlPattern:'*://*/api/*'}]});
 const run=async expression=>(await rpc('Runtime.evaluate',{expression,returnByValue:true})).result.value;
 for(const [lang,w,h] of [['vi',1366,768],['en',390,844]]){
  if(hook)await rpc('Page.removeScriptToEvaluateOnNewDocument',{identifier:hook.identifier});
  hook=await rpc('Page.addScriptToEvaluateOnNewDocument',{source:"for(const key of ['aurelia-language','maisonan-landing-language','maisonan-language'])localStorage.setItem(key,'"+lang+"');"});
  await rpc('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<500});
  await rpc('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  for(const [route,selector] of [['/','.ed-mark'],['/login','input[type=password]'],['/setup','input[placeholder]'],['/aurelia-saigon','header']]){
   const slug=route.slice(1)||'landing';
   await rpc('Page.navigate',{url:base+route});
   const ready=await until(()=>run('location.pathname.replace(/\\/$/,"")==='+JSON.stringify(route.replace(/\/$/,''))+'&&!!document.querySelector('+JSON.stringify(selector)+')'),slug).catch(()=>false);
   await delay(820);
   const row=await run(`(()=>{const text=[document.title,document.body.innerText,...Array.from(document.querySelectorAll('[title],[aria-label],[placeholder],[alt]'),n=>['title','placeholder','aria-label','alt'].map(k=>n.getAttribute(k)).join(' '))].join(' ');
    return {old:/luxora|aurelia hospitality group|maison an hospitality group|lux-grp|aur-grp/i.test(text),product:text.includes('Aurelia Grand Saigon'),group:text.includes('Aurelia Group'),hotel:document.title.includes('Aurelia Grand Saigon'),overflow:document.documentElement.scrollWidth>innerWidth+1,lang:document.documentElement.lang}})()`);
   output.push({slug,w,ready,...row});console.log(slug,w,ready,row);
   const shot=await rpc('Page.captureScreenshot',{format:'jpeg',quality:80});
   fs.writeFileSync(path.join(out,[phase,slug,lang].join('-')+'.jpg'),Buffer.from(shot.data,'base64'));
   if(slug==='setup'&&!before&&process.argv.includes('--scope')){
    // A standalone component fixture, never authenticated or routed to production.
    const {buildSync}=await import('esbuild');
    const {outputFiles}=buildSync({
      stdin:{resolveDir:path.resolve('client/src'),loader:'tsx',contents:`
        import {createRoot} from 'react-dom/client';
        import {useState} from 'react';
        import {LanguageProvider} from './i18n/LanguageContext';
        import {Topbar} from './components/layout/Topbar';
        import {OrganizationView} from './components/views/OrganizationView';
        import {maisonanApi} from './services/api';
        const group={id:'g',code:'AG-GRP',name:'Aurelia Group',headquarters:'Saigon',legalName:'QA Fixture',baseCurrency:'VND',timezone:'Asia/Ho_Chi_Minh',status:'ACTIVE'};
        const brand={id:'grand',hotelGroupId:'g',name:'Aurelia Grand',positioning:'',accentColor:'#B8860B',description:'',code:'AUR-GRAND'};
        const site={id:'sgn',brandId:'grand',hotelGroupId:'g',name:'Aurelia Grand Saigon',code:'SGN',propertyType:'CITY_HOTEL',starRating:5,address:'Saigon',trackedRoomsCount:1,totalRooms:1,buildingCount:1,floorCount:1};
        const hierarchy={groups:[group],brands:[brand],properties:[site],inventory:[],buildings:[],floors:[],rooms:[],roomTypes:[]};
        maisonanApi.getOrganization=async()=>hierarchy;
        function Probe(){
          const [scope,set]=useState({});
          const [locked,lock]=useState(false);
          const user={scopeLevel:locked?'PROPERTY':'GROUP',permissions:[],propertyId:locked?'sgn':null};
          return <LanguageProvider>
           <Topbar alerts={[]} language="${lang}" context={{activeUser:user,hierarchy}} scope={scope} onChangeScope={next=>set({...scope,...next})}/>
           <section style={{padding:20}}><button id="probe-role" onClick={()=>lock(true)}>QA · PROPERTY</button>
            <OrganizationView user={{scopeLevel:'GROUP',permissions:[]}} showDashboard={()=>{}}/></section>
          </LanguageProvider>
        }
        const mount=document.createElement('main');document.body.replaceChildren(mount);
        createRoot(mount).render(<Probe/>);
      `},jsx:'automatic',bundle:true,platform:'browser',write:false,minify:true,define:{'import.meta.env':'{}','process.env.NODE_ENV':'"production"'}
    });
    await rpc('Runtime.evaluate',{expression:outputFiles[0].text});
    await until(()=>run("!!document.querySelector('#topbar-brand')&&document.body.innerText.includes('Aurelia Group')"),'scope fixture');
    for(const field of ['brand','property']){
     await run('document.getElementById("topbar-'+field+'").focus()');
     for(const type of ['keyDown','keyUp'])await rpc('Input.dispatchKeyEvent',{type,key:'End',code:'End',windowsVirtualKeyCode:35});
    }
    await until(()=>run("document.querySelector('#topbar-property').value==='sgn' && document.querySelector('#topbar-brand').value==='grand'"),'property selection');
    await delay(250);
    const proof=await rpc('Page.captureScreenshot',{format:'jpeg',quality:80});
    fs.writeFileSync(path.join(out,'fixture-scope-'+lang+'.jpg'),Buffer.from(proof.data,'base64'));
    await run('document.getElementById("probe-role").click()');
    await until(()=>run("document.querySelector('#topbar-property').disabled && document.querySelector('#topbar-brand').disabled"),'scope lock');
    output.at(-1).scopeFixture='GROUP selects brand and property, PROPERTY locked';
   }
  }
 }
 fs.writeFileSync(path.join(out,phase+'.json'),JSON.stringify({anonymousFixtures:true,output,errors},null,2));
 if(!before){assert.deepEqual(errors,[]);assert.ok(output.every(r=>r.ready&&!r.old&&!r.overflow&&(r.slug==='aurelia-saigon'?r.hotel:r.product)&&(r.slug!=='setup'||r.group)));}
}finally{ws?.close();edge.kill()}
