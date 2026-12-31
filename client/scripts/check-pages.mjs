import assert from 'node:assert/strict';
import {onRequest as auth} from '../functions/api/auth/[[action]].js';
import {onRequest as api} from '../functions/api/[[path]].js';
import {onRequest as report} from '../functions/api/report/gm.js';

const origin='https://maison-an.pages.dev';
const request=(path,options={})=>new Request(origin+'/api/'+path,options);
const unauthenticated=await auth({request:request('auth/me'),env:{}});
assert.equal(unauthenticated.status,503);
const fakeBackend={async fetch(req){
  const path=new URL(req.url).pathname;
  if(path==='/api/auth/login'){
    assert.equal(req.method,'POST');
    assert.equal(req.headers.get('origin'),origin);
    assert.equal((await req.json()).email,'operator@example.test');
    return Response.json({user:{id:'test'}},{headers:{'Set-Cookie':'__Host-maisonan_session=test; Path=/; Secure; HttpOnly; SameSite=Strict'}});
  }
  if(req.headers.get('cookie')!=='__Host-maisonan_session=test')return Response.json({error:'Session required'},{status:401});
  return Response.json({path});
}};
const env={PMS:fakeBackend};
const headers={origin,'x-maisonan-request':'1','Content-Type':'application/json'};
const login=(opts={})=>auth({request:request('auth/login',{method:'POST',headers,body:JSON.stringify({email:'operator@example.test'}),...opts}),env});
assert.equal((await login({headers:{...headers,origin:'https://other.test'}})).status,403);
assert.equal((await login({headers:{origin}})).status,403);
const response=await login();
assert.equal(response.status,200);
assert.match(response.headers.get('set-cookie'),/HttpOnly/);
assert.equal((await auth({request:request('auth/me'),env})).status,401);
const cookie='test_unrelated=x; '+response.headers.get('set-cookie').split(';')[0];
for(const path of ['auth/me','auth/status','auth/register','auth/tour','auth/language','auth/properties','auth/logout','v1/context','public/booking','guest/account','aurelia/rooms']){
  const get=['auth/me','auth/properties','v1/context'].includes(path);
  const handler=path.startsWith('auth/')?auth:api;
  const res=await handler({request:request(path,{method:get?'GET':'POST',headers:{...headers,cookie}}),env});
  assert.match(res.headers.get('cache-control'),/no-store/);
  assert.equal((await res.json()).path,'/api/'+path);
}
assert.equal((await auth({request:request('auth/demo-accounts'),env})).status,404);
assert.equal((await report({request:request('report/gm'),env:{}})).status,405);
console.log('Pages routes, offline response, session forwarding and origin checks passed (stub PMS).');
