import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createConnection} from 'node:net';
import {setTimeout as wait} from 'node:timers/promises';

process.env.MAISONAN_AUDIT_RUN='v6';
const {root,client,server,apiPort,uiPort,isolatedEnv,database,ensureSandbox,backendArgs}=await import('./system-audit/paths.mjs');
const origin='http://127.0.0.1:15600';
const vite=resolve(root,'node_modules/vite/bin/vite.js');
const ui='http://localhost:'+uiPort;
const sim='http://127.0.0.1:14602';
const api='http://127.0.0.1:'+apiPort;
const links={pms:ui+'/maisonan',hotel:ui+'/aurelia-saigon',sim:sim+'/showcase.html#trai-nghiem-3d'};
const owned=new Map();
let locked=false;
const get=async(url,json=false)=>{
  try {
    const res=await fetch(url,{signal:AbortSignal.timeout(3000),redirect:'error'});
    if(res.ok)return json?await res.json():await res.text();
  }catch{}
};
const busy=(port,host='127.0.0.1')=>new Promise(resolve=>{
  const socket=createConnection({port,host});
  const done=value=>{socket.destroy();resolve(value);};
  socket.on('error',()=>done(false)).once('connect',()=>done(true)).setTimeout(1200,()=>done(true));
});
const open=url=>{
  console.log(url);
  if(!process.argv.includes('--no-open')&&!process.env.MAISON_NO_OPEN)
    spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'}).unref();
};
const checks={
  api:async()=> (await get(api+'/api/v1/health',true))?.status==='OK' &&
    (await get(api+'/api/aurelia/catalog',true))?.demoRegistration===true,
  web:async()=> (await get(ui+'/aurelia-saigon'))?.includes('/aurelia-saigon/src/main.js') &&
    (await get(ui+'/login'))?.includes('/src/main.tsx'),
  sim:async()=> (await get(sim+'/showcase.html'))?.includes('/src/showcase.tsx'),
  bridge:async()=> (await get('http://127.0.0.1:4788/health',true))?.model==='qwen3:4b'
};
async function ensure(name,port,cwd,args,env){
  if(await checks[name]())return;
  if(await busy(port)||await busy(port,'::1'))throw Error('Cổng '+port+' đang bận. Hãy kiểm tra dịch vụ rồi thử lại.');
  const child=spawn(process.execPath,args,{cwd,env,windowsHide:true,stdio:'ignore'});
  owned.set(name,child);
  const forget=()=>{if(owned.get(name)===child)owned.delete(name);};
  child.once('exit',forget).once('error',forget);
  for(let i=0;i<90&&owned.has(name);i++){
    await wait(400);
    if(await checks[name]())return;
  }
  if(owned.has(name))child.kill();
  throw Error('Dịch vụ '+port+' chưa sẵn sàng. Kiểm tra cài đặt và dữ liệu demo.');
}
function stop(){
  for(const child of [...owned.values()].reverse())if(child.exitCode===null&&!child.killed)child.kill();
}
async function launch(action){
  if(action==='stop'){stop();return 'Đã dừng dịch vụ do cửa sổ này mở.';}
  if(!existsSync(vite)||!existsSync(resolve(root,'node_modules/tsx/dist/loader.mjs')))
    throw Error('Cần cài phụ thuộc. Xem hướng dẫn cài lần đầu.');
  if(action==='sim'){
    await ensure('sim',14602,client,[vite,'--host','127.0.0.1','--port','14602','--strictPort']);
    let ready=false;
    try {
      await ensure('bridge',4788,root,['--import','tsx','client/scripts/simulation-ai.ts']);
      ready=(await get('http://127.0.0.1:4788/health',true))?.ready;
    }catch{}
    open(links.sim);
    return ready?'Sa bàn sẵn sàng · Qwen3 khả dụng':'Sa bàn sẵn sàng · Chế độ thuật toán';
  }
  ensureSandbox();
  if(!existsSync(database))throw Error('Thiếu cơ sở dữ liệu demo V6. Sa bàn vẫn hoạt động độc lập.');
  if(!existsSync(resolve(root,'node_modules/.prisma/client/index.js')))throw Error('Cần chạy npm run prisma:generate');
  const env=isolatedEnv();
  await ensure('api',apiPort,server,backendArgs,env);
  await ensure('web',uiPort,client,[vite,'--host','localhost','--port',String(uiPort),'--strictPort'],env);
  open(links[action]);
  return 'Đã mở · API và giao diện sẵn sàng';
}
const page=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Maison An · Khởi động</title>
<style>body{background:#faf6f0;color:#0f172a;font:16px system-ui;display:grid;min-height:96vh;place-items:center}main{width:min(86vw,420px);text-align:center}h1{font:52px Georgia;margin:0 0 18px}small{color:#82600d;letter-spacing:.15em}button{display:block;width:100%;padding:16px;border:1px solid #b8860b;background:white;color:inherit;border-radius:14px;cursor:pointer;margin-top:12px;font:inherit}button:first-of-type,button:hover{color:white;background:#0f172a}button:disabled{opacity:.6}p{min-height:48px}</style>
<main><small>AURELIA GROUP</small><h1>Maison An</h1>
<div id="services"></div>
<button id="pms">Mở Maison An</button><button id="hotel">Mở Aurelia Grand Saigon</button>
<button id="sim">Trải nghiệm sa bàn 3D</button><button id="stop">Dừng hệ thống</button>
<p role="status">Chọn ứng dụng để bắt đầu.</p></main>
<script>
const buttons=document.querySelectorAll('button'),note=document.querySelector('p');
async function refresh(){document.querySelector('#services').textContent=await (await fetch('/status')).text()}
refresh();
for(const b of buttons)b.onclick=async()=>{
 buttons.forEach(o=>o.disabled=true);note.textContent='Đang kiểm tra dịch vụ…';
 try{
   const response=await fetch('/'+b.id,{method:'POST',headers:{'X-Maison':'launcher'}});
   note.textContent=await response.text();
   if(response.ok && response.headers.has('X-Maison-URL')){
     const link=document.createElement('a');
     link.href=response.headers.get('X-Maison-URL');
     link.target='_blank';link.rel='noopener noreferrer';link.textContent='Mở trong tab mới';
     note.append(document.createElement('br'),link);
   }
   await refresh();
 }
 catch{note.textContent='Hãy mở lại START_MAISON_AN.bat'}
 finally{buttons.forEach(o=>o.disabled=false)}
}
</script></html>`;
const app=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'");
  res.setHeader('Content-Type','text/plain; charset=utf-8');
  if(req.headers.host!==origin.slice(7))return res.writeHead(403).end();
  if(req.method==='GET'&&req.url==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(page);
  if(req.method==='GET'&&req.url==='/status'){
    const names=['API','Web','3D','Cầu nối'];
    return res.end((await Promise.all(Object.values(checks).map(async(check,i)=>names[i]+(await check()?' ✓':' –')))).join('  ·  '));
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-maison']!=='launcher'||!/^\/(pms|hotel|sim|stop)$/.test(req.url))return res.writeHead(403).end();
  if(locked)return res.writeHead(409).end('Đang mở ứng dụng. Vui lòng đợi.');
  locked=true;
  try{
    const action=req.url.slice(1);
    const message=await launch(action);
    if(links[action])res.setHeader('X-Maison-URL',links[action]);
    res.end(message);
  }
  catch(err){res.writeHead(503).end(err.message);}
  finally{locked=false;}
});
app.on('error',async()=>{
  if((await get(origin))?.includes('Maison An · Khởi động'))open(origin);
  else {console.error('Cổng 15600 đang bận.');process.exitCode=1;}
});
process.once('exit',stop);
process.once('SIGINT',()=>{stop();app.close()});
process.once('SIGTERM',()=>{stop();app.close()});
app.listen(15600,'127.0.0.1',()=>open(origin));
