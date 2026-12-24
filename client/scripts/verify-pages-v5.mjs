// Build to an isolated preview folder. Leave the default dist-showcase untouched.
import {build,preview} from 'vite';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {resolve} from 'node:path';
const cwd=process.cwd(), client=resolve(cwd,'client');
const base='/maison-preview/',outDir=resolve(cwd,'node_modules/.cache/maison-v5-pages');
process.env.VITE_SHOWCASE_BASE=base;
process.chdir(client);
if(!process.argv.includes('--reuse'))await build({root:client,configFile:resolve(client,'vite.showcase.config.ts'),mode:'showcase',build:{outDir,emptyOutDir:true}});
const server=await preview({root:client,configFile:false,base,build:{outDir},preview:{host:'127.0.0.1',port:14869,strictPort:true}});
try{
  const child=spawn(process.execPath,['--experimental-websocket','client/scripts/verify-workspace-browser.mjs','--pages'],{
    cwd,windowsHide:true,stdio:'inherit',env:{...process.env,SIM_PREVIEW:'http://127.0.0.1:14869'+base.slice(0,-1)}
  });
  const [code]=await once(child,'exit');
  if(code!==0)throw Error('Pages browser check failed');
}finally{server.httpServer.closeAllConnections();await server.close();}

