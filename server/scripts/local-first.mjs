import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
process.env.MAISONAN_AUDIT_RUN='v6';
const {root,client,server,isolatedEnv,database,backendArgs}=await import('./system-audit/paths.mjs');
const url='http://localhost:5173';
const api='http://127.0.0.1:3001';
const children=[];
let stopping=false;
function stop(code=0){
 if(stopping)return;
 stopping=true;
 for(const child of children)child.kill();
 process.exitCode=code;
}
for(const sig of ['SIGINT','SIGTERM']) process.on(sig,()=>stop());
function start(cwd,args,env){
 const child=spawn(process.execPath,args,{cwd,env,stdio:'inherit',windowsHide:true});
 children.push(child);
 child.on('error',()=>stop(1));
 child.on('exit',code=>stop(code??1));
}
async function healthy(address){
 try {const r=await fetch(address+'/api/v1/health',{signal:AbortSignal.timeout(1800)});return r.ok&&(await r.json()).status==='OK';}catch{return false;}
}
async function ready(address){
 for(let i=0;i<80&&!stopping;i++){if(await healthy(address))return;await wait(500);}
 throw Error('Chưa kết nối được '+address);
}
try{
 if(!await healthy(api)){
  const custom=process.env.MAISONAN_SQLITE_URL||process.env.LUXORA_SQLITE_URL;
  const env= !custom&&existsSync(database)?isolatedEnv(database,3001,url+',http://127.0.0.1:5173'):
    {...process.env,PORT:'3001',MAISONAN_BIND_HOST:'127.0.0.1',MAISONAN_FRONTEND_ORIGINS:url+',http://127.0.0.1:5173'};
  console.log(env.DEMO_MODE==='true'?'Maison An · SQLite demo V6':'Maison An · SQLite cấu hình máy');
  start(server,env.DEMO_MODE==='true'?backendArgs:backendArgs.slice(2),env);
  await ready(api);
 }
 // The local advisor is optional. Its absence must not terminate PMS.
 if(process.env.MAISONAN_ADVISOR!=='off'){
  const bridge=await fetch('http://127.0.0.1:4788/health',{signal:AbortSignal.timeout(2400)}).catch(()=>null);
  if(!bridge){
   const advisor=spawn(process.execPath,['--import','tsx','client/scripts/simulation-ai.ts'],{cwd:root,stdio:'inherit',windowsHide:true});
   children.push(advisor);
   advisor.on('error',()=>console.warn('Maison An · Chế độ điều phối ngoại tuyến'));
  }
 }
 if(!await healthy(url)) start(client,[join(root,'node_modules/vite/bin/vite.js'),'--host','localhost','--port','5173','--strictPort'],{...process.env,PMS_DEV_ORIGIN:api});
 await ready(url);
 console.log('Maison An · '+url+'/maisonan/   ·   '+url+'/#trai-nghiem-3d');
 if(process.env.MAISONAN_NO_OPEN!=='1'&&process.argv.includes('--open')&&process.platform==='win32')
  spawn('rundll32.exe',['url.dll,FileProtocolHandler',url+'/maisonan/'],{windowsHide:true,stdio:'ignore'}).unref();
}catch(e){console.error(e.message);stop(1);}
