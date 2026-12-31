import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { isAbsolute } from 'node:path';

process.env.MAISONAN_SQLITE_URL ??= process.env.LUXORA_SQLITE_URL || 'file:./dev.db';
const require = createRequire(import.meta.url);
const command = process.argv[2];
const commands = { push: ['db', 'push', '--skip-generate'], generate: ['generate'], validate: ['validate'] };
if (!Object.hasOwn(commands, command)) throw new Error('Unknown Prisma command');
if (command === 'push' && process.env.NODE_ENV === 'production' &&
    (!process.env.MAISONAN_SQLITE_URL?.startsWith('file:') || !isAbsolute(process.env.MAISONAN_SQLITE_URL.slice(5)))) {
  throw new Error('Set an absolute MAISONAN_SQLITE_URL before preparing the deployed database');
}
const result = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), ...commands[command], '--schema', 'prisma/schema.prisma'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    MAISONAN_SQLITE_URL: process.env.MAISONAN_SQLITE_URL || process.env.LUXORA_SQLITE_URL || 'file:./dev.db',
    // The Windows schema engine can otherwise exit silently when creating an SQLite file.
    ...(command === 'push' && process.platform === 'win32' ? { RUST_LOG: 'info' } : {}),
  },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

