import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { api, backendArgs, client, database, demo, ensureSandbox, isolatedEnv, root, server, tsx, uiPort } from './paths.mjs';

const command = process.argv[2] ?? 'seed';
const dry = process.argv.includes('--dry-run');
ensureSandbox(command === 'seed' && !dry);
const env = isolatedEnv();
function call(args, cwd = server) {
  const child = spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit' });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}
const audit = resolve(server, 'scripts/system-audit');
const vite = resolve(root, 'node_modules/vite/bin/vite.js');
if (command === 'seed') {
  if (!dry && !existsSync(database)) call(['scripts/database.mjs', 'push']);
  call([tsx, resolve(audit, 'seed.ts'), ...(dry ? ['--dry-run'] : [])]);
} else if (command === 'verify') {
  if (!existsSync(database)) throw new Error('Chạy seed:demo trước khi kiểm tra.');
  call([tsx, resolve(audit, 'verify.ts')]);
} else if (command === 'provision') {
  if (!existsSync(database)) throw new Error('Chạy seed:demo trước khi đồng bộ tài khoản.');
  call([tsx, resolve(audit, 'provisionAccounts.ts')]);
} else if (command === 'test') {
  if (!existsSync(database)) throw new Error('Chạy seed:demo trước khi kiểm thử.');
  call([tsx, resolve(audit, 'business.test.ts')]);
} else if (command === 'recover') {
  if (!existsSync(database)) throw new Error('Chạy seed:demo trước khi dùng khôi phục cục bộ.');
  call([tsx, resolve(audit, 'recoverGuest.ts'), ...process.argv.slice(3)]);
} else if (command === 'start') {
  if (!existsSync(database)) throw new Error(process.env.MAISONAN_AUDIT_RUN==='v6'?'Chưa có bản sao V6. Kiểm tra audit:v6 và provision:v6 theo README.':'Chạy seed:demo trước khi mở giao diện demo.');
  const services = [
    spawn(process.execPath, backendArgs, { cwd: server, env, stdio: 'inherit', windowsHide: true }),
    spawn(process.execPath, [vite, '--host', 'localhost', '--port', String(uiPort), '--strictPort'], { cwd: client, env, stdio: 'inherit', windowsHide: true }),
  ];
  function stop() { services.forEach(child => { if (child.exitCode === null) child.kill(); }); }
  for (const child of services) child.on('exit', (code) => { stop(); if (code) process.exitCode = code; });
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  console.log('Local demo API', api, '· SQLite', database);
} else {
  throw new Error('Lệnh hợp lệ: seed, provision, verify, test, recover, start.');
}

