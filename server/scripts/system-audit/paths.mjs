import { existsSync, lstatSync, mkdirSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = realpathSync(fileURLToPath(new URL('../../../', import.meta.url)));
export const server = resolve(root, 'server');
export const client = resolve(root, 'client');
const demoRoot = resolve(root, '.audit-demo');
const auditRun = process.env.MAISONAN_AUDIT_RUN;
if (auditRun && auditRun !== 'v6' && !/^[a-z0-9][a-z0-9-]{2,70}$/.test(auditRun)) throw new Error('Invalid audit run folder');
export const demo = auditRun ? resolve(demoRoot, auditRun) : demoRoot;
export const database = resolve(demo, 'demo.db');
/** @param {string} path */
export const databaseUrl = path => 'file:' + path.replaceAll('\\', '/');
export const tsx = resolve(root, 'node_modules/tsx/dist/cli.mjs');
export const backendArgs = [
  '--import', new URL('./local-fetch.mjs', import.meta.url).href,
  '--import', pathToFileURL(resolve(root, 'node_modules/tsx/dist/loader.mjs')).href,
  'src/index.ts',
];
export const apiPort = auditRun === 'v6' ? 15601 : 14601;
export const uiPort = auditRun === 'v6' ? 15602 : 14602;
export const api = 'http://localhost:' + apiPort;
export const ui = 'http://localhost:' + uiPort;

export function ensureSandbox(create = false) {
  if (process.env.NODE_ENV === 'production') throw new Error('Lệnh audit chỉ chạy ở môi trường demo.');
  if (process.env.MAISONAN_SQLITE_URL && process.env.MAISONAN_SQLITE_URL !== databaseUrl(database))
    throw new Error('Biến MAISONAN_SQLITE_URL trỏ ngoài tập tin demo.');
  for (const folder of new Set([demoRoot, demo])) {
    if (existsSync(folder) && (!lstatSync(folder).isDirectory() || realpathSync(folder) !== folder))
      throw new Error('Thư mục audit phải nằm trong workspace.');
  }
  if (create) mkdirSync(demo, { recursive: true, mode: 0o700 });
  assertFile(database);
}

/** @param {string} path */
export function assertFile(path) {
  if (dirname(path) !== demo) throw new Error('Tệp audit nằm ngoài thư mục demo.');
  if (existsSync(path)) {
    const entry = lstatSync(path);
    if (!entry.isFile() || entry.isSymbolicLink() || entry.nlink !== 1 || realpathSync(path) !== path)
      throw new Error('Tệp audit phải là tệp thường với một đường dẫn duy nhất.');
  }
}

export function isolatedEnv(db = database, port = apiPort, frontend = ui) {
  assertFile(db);
  const base = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(path|pathext|comspec|systemroot|windir|temp|tmp|home|userprofile|localappdata|appdata)$/i.test(key)));
  return { ...base, NODE_ENV: 'development', MAISONAN_SQLITE_URL: databaseUrl(db), MAISONAN_FRONTEND_ORIGINS: frontend,
    ...(auditRun ? { MAISONAN_AUDIT_RUN: auditRun } : {}),
    DOTENV_CONFIG_PATH: resolve(demo, 'no-external-env'), AURELIA_DEMO_MODE: '1', PORT: String(port),
    DEMO_MODE: 'true', DEMO_OTP_ENABLED: 'true', DEMO_OTP_CODE: '1807',
    CHECKPOINT_DISABLE: '1', PRISMA_HIDE_UPDATE_MESSAGE: '1',
    VITE_MAISONAN_LOCAL_DEMO: auditRun === 'v6' ? '0' : '1', VITE_API_URL: 'http://localhost:' + port, MAISONAN_BIND_HOST: '127.0.0.1' };
}

