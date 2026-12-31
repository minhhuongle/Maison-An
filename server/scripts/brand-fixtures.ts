// Run from workspace root with node --import tsx server/scripts/brand-fixtures.ts
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { createInitialSeedDataset } from '../src/dataAccess/seed/hospitalitySeed';
import { upgradeAureliaSample } from '../src/dataAccess/prisma/aurelia';
import { demoIdentity } from '../src/dataAccess/demoIdentity';

async function verify() {
  const dir=mkdtempSync(join(tmpdir(),'maison-an-group-'));
  const schema=join(dir,'schema.prisma');
  copyFileSync(resolve('server/prisma/schema.prisma'),schema);
  const url='file:./brand-fixture.db';
  writeFileSync(join(dir,'brand-fixture.db'),'',{flag:'wx'});
  execFileSync(process.execPath,[resolve('node_modules/prisma/build/index.js'),'db','push','--skip-generate','--schema',schema],{
    cwd:dir,env:{...process.env,MAISONAN_SQLITE_URL:url,RUST_LOG:'info'},stdio:'pipe',
  });
  const db = new PrismaClient({datasourceUrl:'file:'+join(dir,'brand-fixture.db').replaceAll('\\','/')});
  const {hotelGroups,brands,properties} = createInitialSeedDataset();
  const [group]=hotelGroups;
  assert.equal(group.id,demoIdentity.id);
  assert.equal(group.code,'AG-GRP'); assert.equal(group.name,'Aurelia Group');
  try {
    await db.hotelGroup.create({data:{...group,legalName:'Fixture Legal Name'}});
    const other=await db.hotelGroup.create({data:{...group,id:'other',code:'OTHER',name:'Aurelia Hospitality Group'}});
    await db.brand.createMany({data:brands});
    await db.property.createMany({data:properties});
    const relationships=async()=>({
      count:await db.hotelGroup.count(),
      brands:await db.brand.findMany({select:{id:true,hotelGroupId:true},orderBy:{id:'asc'}}),
      properties:await db.property.findMany({select:{id:true,brandId:true,hotelGroupId:true},orderBy:{id:'asc'}})
    });
    const original=await relationships();
    const read=()=>db.hotelGroup.findUniqueOrThrow({where:{id:group.id}});
    const apply=()=>upgradeAureliaSample(db,{dryRun:false});
    assert.equal((await apply()).status,'unchanged');
    for (const code of ['LUX-GRP','AUR-GRP','AG-GRP']){
      await db.hotelGroup.update({where:{id:group.id},data:{code,name:'Previous name'}});
      await db.property.update({where:{id:properties[0].id},data:{name:'MaisonAn Grand Saigon'}});
      const before=await read();
      assert.equal((await upgradeAureliaSample(db)).status,'planned');
      assert.deepEqual(await read(),before);
      assert.equal((await apply()).status,'applied');
      assert.deepEqual(await read(),{...before,code:'AG-GRP',name:'Aurelia Group'});
      assert.equal((await apply()).writes,0);
      assert.deepEqual(await relationships(),original);
      assert.deepEqual(await db.hotelGroup.findUniqueOrThrow({where:{id:other.id}}),other);
    }
    await db.hotelGroup.update({where:{id:group.id},data:{code:'AUR-GRP'}});
    await db.hotelGroup.update({where:{id:other.id},data:{code:'AG-GRP'}});
    const conflict=await db.hotelGroup.findMany({orderBy:{id:'asc'}});
    await assert.rejects(apply(),/AG-GRP_CONFLICT/);
    await assert.rejects(upgradeAureliaSample(db),/AG-GRP_CONFLICT/);
    assert.deepEqual(await db.hotelGroup.findMany({orderBy:{id:'asc'}}),conflict);
    assert.deepEqual(await relationships(),original);
    console.log(JSON.stringify({fresh:true,oldCodes:2,repairName:true,repeated:true,unrelated:true,dryRun:true,conflict:true,
      countsBeforeAndAfter:[original.count,original.brands.length,original.properties.length],relationsStable:true,legalNameStable:true}));
  } finally { await db.$disconnect(); }
}
verify().catch(error=>{console.error(error.name,error.code,(error.stderr?.toString()??error.message).slice(-560));process.exitCode=1;});
