// Explicitly opt in to an isolated SQLite demo. No implicit dotenv or default database.
import { PrismaClient } from '@prisma/client';
import { resolve,isAbsolute } from 'node:path';
import { existsSync } from 'node:fs';
import { upgradeAureliaSample } from '../src/dataAccess/prisma/aurelia';

async function main(){
  const [target,mode='--dry-run']=process.argv.slice(2);
  if(!target || !isAbsolute(target) || !existsSync(target) || !/\.db$/i.test(target) ||
    !['--dry-run','--apply'].includes(mode) || process.env.NODE_ENV==='production' || process.env.MAISONAN_RUNTIME_PROFILE==='online-demo'){
    throw Error('Give an absolute path to an isolated demo .db and --dry-run or --apply.');
  }
  const db=new PrismaClient({datasourceUrl:'file:'+resolve(target).replaceAll('\\','/')});
  try{console.log(await upgradeAureliaSample(db,{dryRun:mode!=='--apply'}));}
  finally{await db.$disconnect();}
}
main().catch(err=>{console.error(err.message==='AG-GRP_CONFLICT'?err.message:'Group update aborted');process.exitCode=1;});
