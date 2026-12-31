// Local test server only. Test time never enters the production request path.
import {resolve} from 'node:path';
import {existsSync} from 'node:fs';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
import {tsImport} from 'tsx/esm/api';
process.env.MAISONAN_AUDIT_RUN='v6';
const {ensureSandbox,isolatedEnv,demo,assertFile}=await import('../system-audit/paths.mjs');
ensureSandbox();
assert.match(process.argv[2],/^otp-[a-f0-9]{12}\.db$/);
const file=resolve(demo,process.argv[2]);
assertFile(file);assert(existsSync(file));
Object.assign(process.env,isolatedEnv(file,15611));
const {registrationDemoCode,runtimeConfig}=await tsImport('../../src/runtime.ts',import.meta.url);
const prod={...process.env,NODE_ENV:'production',MAISONAN_RUNTIME_PROFILE:'production'};
assert.equal(registrationDemoCode(prod),undefined);
assert.throws(()=>runtimeConfig(prod),/OTP/);
assert.equal(registrationDemoCode(),'1807');
await import('../system-audit/local-fetch.mjs');
const clock=Date.now;
let offset=0;
Date.now=()=>clock()+offset;
createInterface({input:process.stdin}).on('line',line=>{
  if(line==='resend')offset+=61000;
  if(line==='expire')offset+=601000;
  console.log('clock advanced');
});
await tsImport('../../src/index.ts',import.meta.url);
