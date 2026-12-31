process.env.MAISONAN_AUDIT_RUN='v6';
const {ensureSandbox,isolatedEnv}=await import('../system-audit/paths.mjs');
ensureSandbox();
Object.assign(process.env,isolatedEnv());
await import('../system-audit/local-fetch.mjs');
await import('tsx/esm/api').then(({tsImport})=>tsImport('../../src/index.ts',import.meta.url));
