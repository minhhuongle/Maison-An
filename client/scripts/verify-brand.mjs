// Read-only dictionary and entrypoint consistency check, independent of database state.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {identity} from '../src/config/identity.ts';
import {demoIdentity} from '../../server/src/dataAccess/demoIdentity.ts';
import {landingCopy} from '../src/i18n/landingCopy.ts';

const load=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
assert.deepEqual({...identity},{product:'Aurelia Grand Saigon',os:'Aurelia Grand Saigon OS',phone:'Aurelia Grand Saigon Phone',
 desktop:'Aurelia Grand Saigon Desktop',staffThread:'Nhân viên Aurelia',group:'Aurelia Group',groupCode:'AG-GRP',hotel:'Aurelia Grand Saigon'});
assert.equal(demoIdentity.name,identity.group);
assert.equal(demoIdentity.code,identity.groupCode);
for(const locale of ['vi','en']){
 assert.ok(landingCopy[locale].seoTitle.startsWith(identity.product));
 assert.ok(landingCopy[locale].product.includes(identity.product));
}
for(const file of ['index.html','showcase.html','aurelia-saigon/index.html']){
 const expected=file.includes('saigon')?identity.hotel:identity.product;
 const html=load(file);
 assert.ok(html.includes('<title>'+expected));
 assert.doesNotMatch(html.replaceAll('bg-maisonan-canvas',''),/luxora|aurelia hospitality group/i);
}
for(const [file,name] of Object.entries({'../package.json':'maison-an-platform','package.json':'@maison-an/client','../server/package.json':'@maison-an/server'})){
 assert.equal(JSON.parse(load(file)).name,name);
}
const lock=JSON.parse(load('../package-lock.json'));
for(const dir of ['client','server']){
 const name='@maison-an/'+dir;
 assert.equal(lock.packages[dir].name,name);
 assert.equal(lock.packages['node_modules/'+name].resolved,dir);
}
assert.equal(lock.packages[''].name,'maison-an-platform');
assert.match(load('src/components/cinematic-intro/management/managementIntro.ts'),/identity\.product/);
assert.match(load('src/components/auth/SetupWizard.tsx'),/placeholder=\{identity\.group\}/);
assert.match(load('src/components/business/TouchpointsView.tsx'),/download=\{'Maison An-/);
console.log('PASS · identity, landing VI/EN, HTML, package lock, group, welcome, intro and QR filename');
