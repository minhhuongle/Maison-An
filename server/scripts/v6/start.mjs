process.env.MAISONAN_AUDIT_RUN = 'v6';
process.argv[2] = 'start';
await import('../system-audit/demo.mjs');
