// Run from maison_an. Do not print matched lines or credentials.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const cwd=fileURLToPath(new URL('../../../',import.meta.url));
const out=join(cwd,'docs/maison-an-v7/brand');
mkdirSync(out,{recursive:true});
const forbidden='luxora|maison an hospitality group|aurelia hospitality group|lux-grp|aur-grp|nhân viên maison an';
const reject=/maison an hospitality group|aurelia hospitality group|lux-grp|aur-grp|nhân viên maison an/i;
function rg(args){
 const r=spawnSync('rg',args,{cwd,encoding:'utf8',maxBuffer:100*1024*1024,stdio:['ignore','pipe','pipe']});
 if(r.error||![0,1].includes(r.status))throw Error('rg failed '+r.status);
 return r;
}
const rows=['scope,file,line,category,visibility'];
function classify(scope,file,number,text){
 let kind='technical',visible='internal';
 if(/^(?:docs|document)\/(?!DEPLOY_GUIDE)/i.test(file)){kind='historical-record';visible='documentation';}
 else if(/\/(?:scripts|__tests__)\//.test(file)){kind='test-or-tool';}
 else if(file.endsWith('demoIdentity.ts')||file.endsWith('prisma/aurelia.ts')){kind='legacy-input';}
 else if(/\.md$|^\.github\/|\.gitignore$|Dockerfile/.test(file)){kind='paths-or-config';visible='developer';}
 else if(reject.test(text)||/(?<![-_\w/])(?:LUXORA|Luxora)(?![\w])/u.test(text)){kind='inspect';visible='review';}
 else if(/luxora-|--luxora|\.maison_an/i.test(text)){kind='css-or-identifier';}
 else if(/@luxora|x-luxora-|luxora\.vn|luxora\./i.test(text)){kind='compatibility';}
 else if(/LUXORA_|__LUXORA/.test(text)){kind='config';}
 else if(/\/luxora/i.test(text)){kind='route-or-import';}
 rows.push([scope,JSON.stringify(file),number,kind,visible].join(','));
}
const files=(result)=>result.stdout.trim().split(/\r?\n/).filter(Boolean).map(name=>name.replaceAll('\\','/').replace(/^\.\//,''));
const plain=rg(['-i','luxora','.']);
const hidden=rg(['-i','--hidden','-l','-g','!.git/**','-g','!**/node_modules/**','-g','!**/.env*','-g','!**/.audit-demo/**','-g','!**/*.db*','-g','!**/dist*/**',forbidden,'.']);
const pattern=new RegExp(forbidden,'i');
for(const file of files(hidden)){
 if(file.endsWith('/brand/legacy.csv')||file.endsWith('/brand/scan.json'))continue;
 readFileSync(join(cwd,file),'utf8').split(/\r?\n/).forEach((text,i)=>{if(pattern.test(text))classify('source',file,i+1,text);});
}
const builds={};
for(const dir of ['maison_an/client/dist','maison_an/client/dist-showcase','maison_an/server/dist']){
 if(!existsSync(join(cwd,dir))){builds[dir]='missing';continue;}
 const hits=rg(['--no-ignore','-il','-g','*.{js,html,json,css,svg,webmanifest}',forbidden,dir]);
 builds[dir]=files(hits).length;
 for(const file of files(hits)){
  readFileSync(join(cwd,file),'utf8').split(/\r?\n/).forEach((text,i)=>{
   if(!pattern.test(text))return;
   if(dir.endsWith('server/dist')&&/demoIdentity\.js|prisma\/aurelia\.js/.test(file))classify('bundle',file,i+1,'legacy');
   else classify('bundle',file,i+1,text);
  });
 }
}
rows.sort((a,b)=>a.startsWith('scope,')?-1:b.startsWith('scope,')?1:a.localeCompare(b));
const review=rows.filter(row=>row.endsWith(',review'));
const summary={plainExit:plain.status,plainLines:plain.stdout.trim().split(/\r?\n/).filter(Boolean).length,hiddenExit:hidden.status,files:files(hidden).length,builds,sourceLines:rows.filter(r=>r.startsWith('source,')).length,bundleLines:rows.filter(r=>r.startsWith('bundle,')).length,review:review.length};
writeFileSync(join(out,'legacy.csv'),rows.join('\n')+'\n');
writeFileSync(join(out,'scan.json'),JSON.stringify(summary,null,2));
console.log(summary);console.log(review.slice(0,20).join('\n'));
assert.equal(review.length,0,'Review flagged lines before release');
