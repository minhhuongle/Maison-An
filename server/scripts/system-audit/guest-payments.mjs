import {copyFileSync,constants,unlinkSync,existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
process.env.MAISONAN_AUDIT_RUN='v6';
const {demo,server,backendArgs,isolatedEnv,ensureSandbox,database}=await import('./paths.mjs');
ensureSandbox();
const testDb=join(demo,'payment-'+randomUUID()+'.db');
assert(!existsSync(database+'-wal'),'Run against an idle demo DB');
copyFileSync(database,testDb,constants.COPYFILE_EXCL);
const origin='http://localhost:15602',port=15624,host='http://127.0.0.1:'+port;
const api=spawn(process.execPath,backendArgs,{cwd:server,env:isolatedEnv(testDb,port,origin),windowsHide:true,stdio:'ignore'});
let cookie='';
async function call(path,body,expected=200,session=cookie){
  const response=await fetch(host+'/api/aurelia/'+path,{
    method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-MaisonAn-Request':'1',Origin:origin,Cookie:session},
    body:body && JSON.stringify(body)
  });
  const data=await response.json();
  assert.equal(response.status,expected,path+': '+response.status+' '+(data.error||''));
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  return data;
}
try{
  for(let i=0;i<90;i++){
    if(api.exitCode!==null)throw Error('Isolated backend stopped');
    if(await fetch(host+'/api/v1/health').then(r=>r.ok).catch(()=>false))break;
    await wait(400);
  }
  const {demo:active,payments}=await call('catalog');
  assert(active&&!payments.card&&!payments.momo&&!payments.vietqr);
  const email=randomUUID()+'@example.com';
  await call('walk-in/session',{name:'Aurelia kiểm thử',email,phone:'+1 202 555 0176'});
  for(const [i,[gateway,method]] of [['VIETQR','QR_PAY'],['MOMO','QR_PAY'],['CARD','CARD'],['DIRECT','CASH']].entries()){
    const day=new Date(Date.now()+(7+i)*86400000).toISOString().slice(0,10);
    const {folioId,amount}=await call('experiences/book',{product:i===1?'CABANA':'CLASSIC',time:i===1?'11:00':'14:00',day,people:2,area:'LOUNGE',settlement:'DIRECT',requestId:randomUUID()});
    assert(folioId && amount>0);
    if(i===0){
      if(payments.bank){
        const slip=await call('bank-instructions',{folioId,amount:1,account:'123'});
        assert(slip.demo && slip.qr.startsWith('000201010211') && slip.qr.includes(slip.account) && slip.amount===amount);
        assert(!slip.reference && slip.qr.includes('QRIBFTTA'));
        await call('bank-instructions',{folioId},404,'');
      }
      await call('demo-payment',{folioId,gateway,amount:1},400);
      await call('demo-payment',{folioId,gateway:'FAKE'},400);
      await call('checkout',{folioId,gateway:'MOMO'},400);
      const unpaid=(await call('bookings')).folios.find(f=>f.id===folioId);
      assert.equal(unpaid.balance,amount);
      assert.equal(unpaid.payments.length,0);
    }
    for(let retry=0;retry<2;retry++)assert((await call('demo-payment',{folioId,gateway,amount})).confirmed);
    const folio=(await call('bookings')).folios.find(f=>f.id===folioId);
    assert(folio.paymentConfirmed && folio.balance===0 && folio.payments.length===1);
    const [payment]=folio.payments;
    assert.equal(payment.method,method);
    assert.equal(payment.simulated,true);
    if(gateway==='MOMO')assert.equal(payment.channel,'MOMO');
    console.log(gateway,method,'balance, history and idempotency OK');
  }
  console.log('Bank configured:',payments.bank,'No live gateways');
}finally{
  if(api.exitCode===null){const stopped=new Promise(resolve=>api.once('exit',resolve));api.kill();await stopped;}
  for(const suffix of ['','-wal','-shm','-journal'])if(existsSync(testDb+suffix))unlinkSync(testDb+suffix);
}
