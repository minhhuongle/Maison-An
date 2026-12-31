const run = process.argv[2];
if (!/^export-qa-\d{8}-\d{6}-[a-f0-9]{8}$/.test(run)) throw Error('Demo snapshot required');
process.env.MAISONAN_AUDIT_RUN=run;
const {ensureSandbox,isolatedEnv,database}=await import('../system-audit/paths.mjs');
ensureSandbox();
Object.assign(process.env,isolatedEnv(database,18631,'http://localhost:18632'));
// Use the existing local workbook QA profile only after pinning the isolated copy.
// The server checks the path, bind address and demo flags again.
process.env.MAISONAN_AUDIT_RUN='v6';
await import('../system-audit/local-fetch.mjs');
await import('tsx/esm/api').then(({tsImport})=>tsImport('../../src/index.ts',import.meta.url));