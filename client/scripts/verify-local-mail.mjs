// Loopback SMTP receiver. No DNS, Internet connection, real account or credential.
import {createServer} from 'node:net';
import {once} from 'node:events';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {preview} from 'vite';
import nodemailer from 'nodemailer';
import {outbox,attachMail} from '../maison-mail.mjs';
const folder=await mkdtemp(join(tmpdir(),'maison-outbox-'));
const received=[];
const smtp=createServer(socket=>{
  let data=false,buf='',mail='';
  socket.setEncoding('utf8');
  socket.write('220 loopback.invalid\r\n');
  socket.on('data',chunk=>{
    buf+=chunk;
    while(buf.includes('\r\n')){
      const index=buf.indexOf('\r\n');
      const line=buf.slice(0,index);buf=buf.slice(index+2);
      if(data&&line!=='.'){mail+=line+'\r\n';continue;}
      if(data){data=false;received.push(mail);void writeFile(join(folder,received.length+'.eml'),mail);}
      if(line==='DATA'){data=true;socket.write('354 Mail\r\n');continue;}
      if(line==='QUIT'){socket.end('221 Bye\r\n');return;}
      socket.write('250 OK\r\n');
    }
  });
});
smtp.listen(0,'127.0.0.1');await once(smtp,'listening');
const transport=nodemailer.createTransport({host:'127.0.0.1',port:smtp.address().port,ignoreTLS:true,secure:false});
const config={transport,from:'local@example.invalid',recipients:['qa@example.invalid']};
const box=outbox(folder,config);
const draft={id:randomUUID(),action:'send',subject:'Maison An',body:'check',approved:true,to:'qa@example.invalid'};
assert.equal((await box.request({...draft,approved:false})).error,'approval');
assert.equal((await box.request({...draft,to:'other@example.invalid'})).error,'recipient');
assert.equal((await box.request({...draft,subject:'bad\r\nexample'})).error,'invalid');
assert.equal((await box.request({...draft,word:{name:'bad.docx',data:'abc'}})).error,'attachment');
assert.equal((await box.request({...draft,due:Date.now()+65000})).state,'queued');
assert.equal((await box.request({action:'cancel',id:draft.id})).state,'cancelled');
assert.equal(received.length,0);
const later={...draft,id:randomUUID(),due:Date.now()+400};
assert.equal((await box.request(later)).state,'queued');
assert.equal((await box.request(later)).error,'duplicate');
await new Promise(r=>setTimeout(r,450));
await Promise.all([outbox(folder,config).poll(),box.poll()]);
assert.equal(received.length,1);
assert.equal((await box.request({action:'check',id:later.id})).state,'accepted');
if(process.argv.includes('--browser')){
  const app=await preview({root:'client',configFile:false,logLevel:'error',build:{outDir:'dist-showcase'},
    preview:{host:'127.0.0.1',port:14689,strictPort:true},
    plugins:[{name:'isolated-test',configurePreviewServer(server){attachMail(server,box);}}]});
  const url='http://127.0.0.1:'+app.httpServer.address().port+'/';
  assert.equal((await fetch(url+'__maison/mail',{method:'POST',body:'{}'})).status,403);
  console.log(JSON.stringify({url,folder}));
  process.stdin.resume();
  process.stdin.once('data',()=>{app.httpServer.close();smtp.close();process.exit(0);});
}else{
  smtp.close();console.log('SMTP loopback: confirmation, allowlist, validation, duplicate prevention, cancellation, restart and concurrent delivery OK');
}
