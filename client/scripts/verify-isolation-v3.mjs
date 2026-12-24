// Read-only checks. Never log matching content.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const client=resolve(root,'maison_an/client');
const simulator=resolve(client,'src/pages/hotel-tour/management/simulation');
const files=new Set();
function add(dir){
  for(const file of readdirSync(dir,{recursive:true,withFileTypes:true})){
    if(file.isFile()&&/\.(?:js|ts|tsx|mjs|css|json|map|txt|md|html)$/.test(file.name))files.add(resolve(file.parentPath??file.path,file.name));
  }
}
add(resolve(client,'dist-showcase'));
add(resolve(client,'src/pages/hotel-tour'));
add(resolve(client,'scripts'));
add(resolve(root,'docs/3d-management-v3'));
if (existsSync(resolve(root,'docs/maison-an-v7'))) add(resolve(root,'docs/maison-an-v7'));
for(const name of execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0')){
  if(name&&existsSync(resolve(root,name))&&/\.(?:js|ts|tsx|mjs|css|json|html|md|txt)$/.test(name))files.add(resolve(root,name));
}
const suspicious=/gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[\w]{42,}|sk-(?:proj-)?[\w-]{32,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;
for(const path of files){
  const src=readFileSync(path,'utf8');
  assert.equal(suspicious.test(src),false,'Potential credential in '+relative(root,path));
  if(path.startsWith(simulator)){
    assert.doesNotMatch(src.match(/\b(?:import|export) .*?from .+/g)?.join('\n')??'',/prisma|\/server\/|\/api\/|\/auth\//i);
    assert.equal(/\$queryRaw|\$executeRaw|['"`]\/api\/|document\.cookie/.test(src),false,'PMS access in '+relative(root,path));
  }
}
console.log('OK',files.size,'working files: credential patterns + simulation module isolation');
