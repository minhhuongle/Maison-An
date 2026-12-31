import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import bcrypt from 'bcryptjs';
import {isLocalAuditDemo} from '../../src/runtime';

const roles:Record<string,[string,string,string,string,string?]>={
 A2:['GROUP_OWNER','GROUP','Executive','Group Owner'],
 A3:['SYSTEM_QA','GROUP','QA','System Architect & QA'],
 A4:['PROPERTY_GM','LGS','Executive','General Manager'],
 A5:['DEPARTMENT_MANAGER','LGS','Front Office','Lễ tân trưởng'],
 A6:['DEPARTMENT_MANAGER','LGS','F&B','Điều phối Dịch vụ & Bếp'],
 R5:['GROUP_OWNER','GROUP','','','001'],R6:['BRAND_MANAGER','BRAND','','','002'],
 R7:['PROPERTY_GM','LGS','','','003'],R8:['DEPARTMENT_MANAGER','LPQ','','','006'],
 R9:['STAFF','LGH','','','029'],R10:['FINANCE_AUDITOR','GROUP','','','008']
};
async function main(){
 const {isolatedEnv,ensureSandbox,database}=await import('../system-audit/paths.mjs');
 ensureSandbox();
 assert.equal(process.env.MAISONAN_AUDIT_RUN,'v6');
 Object.assign(process.env,isolatedEnv());
 assert(isLocalAuditDemo());
 const {prisma}=await import('../../src/dataAccess/prisma/client');
 const {runWorkspace,workspace,workspaceAttribute}=await import('../../src/dataAccess/prisma/workspaceStore');
 const {upgradeAureliaSample}=await import('../../src/dataAccess/prisma/aurelia');
 const {localDemoDatabase}=await import('../../src/application/services/localDemoAccounts');
 const {experienceState}=await import('../../src/application/services/experienceState');
 const {aureliaSite}=await import('../../src/application/services/aureliaAccess');
 const {customerLedger}=await import('../../src/domain/services/customerLedger');
 const rows=JSON.parse(readFileSync(0,'utf8'));
 assert(database.endsWith('demo.db')&&rows.length===26&&new Set(rows.map((r:any)=>r.email)).size===26);
 assert(await localDemoDatabase(prisma));
 const preview=await upgradeAureliaSample(prisma);
 assert.notEqual(preview.status,'unrelated');
 console.log('Group',preview.status,(await upgradeAureliaSample(prisma,{dryRun:false})).writes);
 const marker='qa/workbook-v6';
 const first=!(await prisma.workspaceState.findUnique({where:{namespace:marker}}));
 const hashes=new Map<string,string>();
 for(const r of rows) hashes.set(r.ref,await bcrypt.hash(r.password,12));
 await runWorkspace(undefined,async()=>{
   const {tx,dataset,attributes}=workspace(),site=aureliaSite(),hotelGroupId=site.hotelGroupId;
   const people=experienceState();
   const access=attributes.get('aurelia/access') as {accounts:Map<string,any>};
   const prefs=workspaceAttribute('guestService/profiles',()=>new Map());
   const sites=dataset.properties.filter(s=>s.hotelGroupId===hotelGroupId);
   const ledger=customerLedger(dataset,people,sites.map(s=>s.id));
   const qa={code:'SYSTEM_QA',name:'System Architect & QA',description:'Kiểm thử kỹ thuật và giám sát',defaultScope:'GROUP',permissions:['dashboard:read','organization:read','integrations:read','intelligence:read','admin:audit']};
   await tx.role.upsert({where:{code:qa.code},update:{},create:qa});
   for(const r of rows){
     const {ref,email,name,password}=r,passwordHash=hashes.get(ref)!;
     if(ref.startsWith('K')){
       const key=hotelGroupId+'/'+email,id=r.code;
       assert.equal(id,'KH-'+String(+ref.slice(1)-1).padStart(3,'0'));
       const previous=access.accounts.get(key);
       if(previous)assert(previous.id===id&&previous.status==='ACTIVE'&&await bcrypt.compare(password,previous.passwordHash));
       const found=people.identities.find(x=>x.id===id||x.email===email||x.phone===r.phone);
       assert(!found||found.id===id&&found.email===email&&found.sample);
       const before=ledger.find(x=>x.guestId===id);
       const identity=found??{id,name,propertyId:site.id,sample:true};
       Object.assign(identity,{name,email,phone:r.phone,portalVerified:true});
       if(!found)people.identities.push(identity);
       if(first){
         assert((before?.totalSpent??0)===0);
         Object.assign(identity,{demoOpening:{spent:r.spent,stays:r.visits,priorStays:before?.stays??0}});
         prefs.set(id,{preferences:{room:r.room??'',dietary:r.food??'',notes:''}});
       }
       if(!previous)access.accounts.set(key,{id,name,email,phone:r.phone,propertyId:site.id,language:'vi',demo:'FIXTURE',status:'ACTIVE',createdAt:new Date().toISOString(),demoVerifiedAt:new Date().toISOString(),passwordHash});
       else if(first)previous.phone=r.phone;
       continue;
     }
     const [roleCode,level,department,title,legacy]=roles[ref];
     const id=legacy?'demo-staff-'+legacy:'workbook-'+ref;
     const property=sites.find(s=>s.code===level);
     const scopeLevel=property?'PROPERTY':level;
     const assignment={roleCode,scopeLevel,hotelGroupId,brandId:property?.brandId??(level==='BRAND'?site.brandId:null),propertyId:property?.id??null};
     const previous=await tx.user.findUnique({where:{email},include:{assignment:true}});
     if(previous){
       assert(previous.id===id&&previous.isActive&&previous.status==='ACTIVE'&&Object.entries(assignment).every(([k,v])=>previous.assignment?.[k as keyof typeof assignment]===v));
       if(!await bcrypt.compare(password,previous.passwordHash)){
         // Initial mapping only, on the private V6 snapshot. No later password resets.
         assert(first&&legacy&&previous.id==='demo-staff-'+legacy);
         await tx.user.update({where:{id},data:{passwordHash,tokenVersion:{increment:1}}});
       }
     }else {
       assert(!legacy);
       await tx.user.create({data:{id,email,fullName:name,title,department,passwordHash,assignment:{create:assignment}}});
     }
   }
   attributes.set(marker,{version:1});
 });
 console.log('V6',first?'initialized':'confirmed',await prisma.user.count(),await prisma.customerProfile.count());
 await prisma.$disconnect();
}
main().catch(e=>{console.error('Provision blocked',e.code??e.name,e.stack?.split('\n').find((v:string)=>v.includes('provision.ts:'))?.split('provision.ts:').pop());process.exitCode=1});
