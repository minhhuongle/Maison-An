// For machines that cannot create npm workspace junctions. Run in a new temp copy only.
import {readFileSync,writeFileSync,existsSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';

assert(process.platform==='win32'&&dirname(realpathSync('.'))===realpathSync(tmpdir())&&/^maison-v6-[a-f0-9-]{36}$/.test(basename(process.cwd())));
assert(!existsSync('node_modules')&&!existsSync('.audit-demo'));
const file='package.json',lock='package-lock.json';
const original=readFileSync(file),locked=readFileSync(lock);
const root=JSON.parse(original),tree=JSON.parse(locked);
for(const folder of ['client','server']){
  const sub=tree.packages[folder];
  for(const field of ['dependencies','devDependencies']){
    const list=root[field]??={};
    for(const [name,version] of Object.entries(sub[field]??{})){
      assert(!list[name]||version===list[name]);list[name]=version;
    }
  }
  const link='node_modules/'+sub.name;
  assert(tree.packages[link].link&&tree.packages[link].resolved===folder);
  delete tree.packages[link];delete tree.packages[folder];
}
delete root.workspaces;
tree.packages['']=root;
try{
  writeFileSync(file,JSON.stringify(root));writeFileSync(lock,JSON.stringify(tree));
  const result=spawnSync('npm.cmd ci --offline --no-audit --no-fund',{shell:true,stdio:'inherit',windowsHide:true});
  process.exitCode=result.status??1;
}finally{
  writeFileSync(file,original);writeFileSync(lock,locked);
}
