const { resolve } = require('node:path');
const { PrismaClient } = require('@prisma/client');

const moduleFile = resolve(process.env.MAISONAN_BENCH_ENTRY, '..', 'dataAccess/prisma/client.js');
const prisma = new PrismaClient({ datasourceUrl: process.env.MAISONAN_SQLITE_URL, log: [{ emit: 'event', level: 'query' }] });
const metrics = { queries: 0, queryMilliseconds: 0, parameterBytes: 0, writeQueries: 0, writeBytes: 0, lockQueries: 0, lockMilliseconds: 0 };
prisma.$on('query', ({ query, params, duration }) => {
  metrics.queries++;
  metrics.queryMilliseconds += duration;
  metrics.parameterBytes += Buffer.byteLength(params || '');
  if (/^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(query)) {
    metrics.writeQueries++;
    metrics.writeBytes += Buffer.byteLength(params || '');
  }
  if (params?.includes('workspace-write-lock')) {
    metrics.lockQueries++;
    metrics.lockMilliseconds += duration;
  }
});
require.cache[moduleFile] = { id: moduleFile, filename: moduleFile, loaded: true, exports: { prisma } };
process.on('message', (message) => {
  if (message === 'sample') process.send({ ...metrics, memory: process.memoryUsage().rss, cpu: process.cpuUsage() });
});

