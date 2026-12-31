// Server-only Vite middleware. No access to PMS, browser account stores or an LLM.
import {homedir} from 'node:os';
import {join} from 'node:path';
import {loadEnv} from 'vite';
import {readFileSync} from 'node:fs';
import {parse} from 'dotenv';
import {mkdir,readdir,readFile,writeFile,rename,unlink} from 'node:fs/promises';
import nodemailer from 'nodemailer';

const address=/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const validId=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const limit=3*1024*1024;
const home=join(homedir(),'.maison-an');
const docType='application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function mailEnv(root,mode){
  const prefixes=['SMTP_','RESEND_'];
  const local=join(home,'mail.env');
  const homeValues=(()=>{try{return parse(readFileSync(local));}catch{return {};}})();
  return {...loadEnv(mode,join(root,'..'),prefixes),...loadEnv(mode,root,prefixes),...homeValues};
}
export function settings(cfg){
  const {SMTP_USER:user,SMTP_PASS:pass,SMTP_HOST:host,SMTP_FROM:from=user}=cfg;
  const port=Number(cfg.SMTP_PORT||465);
  if(!user||!pass||!host||!address.test(from)||![465,587].includes(port))return;
  const recipients=(cfg.SMTP_TO||from).toLowerCase().split(',').map(x=>x.trim()).filter(x=>address.test(x));
  if(!recipients.length)return;
  const transport=nodemailer.createTransport({host,port,secure:port===465,requireTLS:true,
    auth:{user,pass},tls:{minVersion:'TLSv1.2'},connectionTimeout:12000,greetingTimeout:10000,
    socketTimeout:25000,disableFileAccess:true,disableUrlAccess:true});
  return {from,recipients,transport};
}

// One job per explicit confirmation. A claim is exclusive across local servers.
// Never replay an interrupted SMTP transaction whose outcome is unknown.
export function outbox(dir,config){
  const path=(id,suffix)=>join(dir,id+'.'+suffix);
  const read=async id=>JSON.parse(await readFile(path(id,'json'),'utf8'));
  const allowed=job=>config?.from===job.from&&config?.recipients.includes(job.to);
  async function store(job){
    await writeFile(path(job.id,'tmp'),JSON.stringify(job),{mode:0o600});
    await rename(path(job.id,'tmp'),path(job.id,'json'));
  }
  async function run(id,cancel=false){
    try{await writeFile(path(id,'claim'),'',{flag:'wx',mode:0o600});}
    catch(e){if(e.code==='EEXIST')return 'busy';throw e;}
    const job=await read(id);
    if(job.state!=='queued'||(!cancel&&job.due>Date.now())){
      await unlink(path(id,'claim'));return job.state;
    }
    let state='cancelled';
    if(!cancel){
      state='failed';
      if(allowed(job)){
        try{
          const result=await config.transport.sendMail({from:job.from,to:job.to,subject:job.subject,
            text:job.body,attachments:job.word?[{filename:job.word.name,content:Buffer.from(job.word.data,'base64'),contentType:docType}]:[]});
          if(result.accepted?.length===1)state='accepted';
        }catch{/* Do not log message bodies, credentials or SMTP replies. */}
      }
    }
    await store({id,due:job.due,state,finished:Date.now()});
    await unlink(path(id,'claim'));
    return state;
  }
  let polling=false;
  async function poll(){
    if(!config||polling)return;
    polling=true;
    try{
      const names=await readdir(dir).catch(()=>[]);
      for(const name of names){
        const id=name.slice(0,-5);
        if(!name.endsWith('.json')||!validId.test(id))continue;
        const j=await read(id).catch(()=>null);
        if(j?.state==='queued'&&j.due<=Date.now())await run(id);
        if(j?.finished<Date.now()-7*86400000)await unlink(path(id,'json')).catch(()=>{});
      }
    }finally{polling=false;}
  }
  async function request(payload){
    const {action,id,subject,body,word}=payload;
    if(action==='status')return {enabled:!!config};
    if(!validId.test(id))return {error:'invalid'};
    if(action==='check'||action==='cancel'){
      const j=await read(id).catch(()=>null);
      if(!j)return {error:'missing'};
      if(action==='cancel')return {state:await run(id,true)};
      const claimed=await readFile(path(id,'claim')).then(()=>true,()=>false);
      return {state:j.state==='queued'&&claimed?'busy':j.state,due:j.due};
    }
    if(!config)return {error:'setup'};
    if(action!=='send'||payload.approved!==true)return {error:'approval'};
    const to=String(payload.to).toLowerCase().trim();
    if(!config.recipients.includes(to))return {error:'recipient'};
    const due=payload.due??Date.now();
    if(!Number.isSafeInteger(due)||due>Date.now()+366*86400000||due<Date.now()-30000||
        typeof subject!=='string'||!subject.trim()||subject.length>180||/[\r\n]/.test(subject)||
        typeof body!=='string'||!body.trim()||body.length>4000)return {error:'invalid'};
    if(word&&(!/^Maison_An_[\w.-]{1,132}\.docx$/.test(word.name)||typeof word.data!=='string'||
        !/^UEsDB[A-Za-z0-9+/=]+$/.test(word.data)||word.data.length>limit))return {error:'attachment'};
    await mkdir(dir,{recursive:true,mode:0o700});
    const job={id,to,from:config.from,subject,body,due,word,state:'queued'};
    // Publish a complete record. Never overwrite a previously confirmed ID.
    try{await writeFile(path(id,'json'),JSON.stringify(job),{mode:0o600,flag:'wx'});}
    catch(e){if(e.code==='EEXIST')return {error:'duplicate'};throw e;}
    return {state:due<=Date.now()?await run(id):'queued',due};
  }
  return {poll,request};
}

export function attachMail(server,box){
  const timer=setInterval(()=>box.poll().catch(()=>{}),10000);
  timer.unref();
  server.httpServer?.once('close',()=>clearInterval(timer));
  server.middlewares.use('/__maison/mail',async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json');
    const host=req.headers.host;
    if(req.method!=='POST'||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||
       !/^(127\.0\.0\.1|localhost):\d+$/.test(host)||req.headers.origin!=='http://'+host||
       req.headers['sec-fetch-site']!=='same-origin'||req.headers['content-type']!=='application/json'){
      res.statusCode=403;res.end('{}');return;
    }
    try{
      const chunks=[];let bytes=0;
      for await(const chunk of req){
        bytes+=chunk.length;
        if(bytes>limit+32000){res.statusCode=413;res.end('{"error":"attachment"}');return;}
        chunks.push(chunk);
      }
      res.end(JSON.stringify(await box.request(JSON.parse(Buffer.concat(chunks).toString('utf8')))));
    }catch{res.statusCode=400;res.end('{"error":"storage"}');}
  });
}
function install(server){
  attachMail(server,outbox(join(home,'outbox'),settings(mailEnv(server.config.root,server.config.mode))));
}
export const localMail=()=>({name:'maison-local-mail',configureServer:install,configurePreviewServer:install});
