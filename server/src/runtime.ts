import { lstatSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

export const auditDemoMarker = 'system-audit-demo-v1';
export const samplePasswordMarker = 'local-demo-sample-passwords-v1';

export function isLocalAuditDemo(env = process.env) {
  if (env.NODE_ENV !== 'development' || env.AURELIA_DEMO_MODE !== '1' || env.DEMO_MODE !== 'true' ||
      env.MAISONAN_BIND_HOST !== '127.0.0.1') return false;
  const file = env.MAISONAN_SQLITE_URL?.slice(5);
  if (!env.MAISONAN_SQLITE_URL?.startsWith('file:') || !file || !isAbsolute(file)) return false;
  try {
    const root = resolve(realpathSync(resolve(__dirname, '../..')), '.audit-demo');
    const path = resolve(file);
    const fromRoot = relative(root, path);
    const entry = lstatSync(path);
    return fromRoot.endsWith('.db') && fromRoot !== '..' && !fromRoot.startsWith('..' + sep) && !isAbsolute(fromRoot) &&
      entry.isFile() && entry.nlink === 1 && realpathSync(path) === path;
  } catch {
    return false;
  }
}

export const registrationDemoCode = (env = process.env) => env.NODE_ENV === 'development' && env.DEMO_MODE === 'true' &&
  env.AURELIA_DEMO_MODE === '1' && env.DEMO_OTP_ENABLED === 'true' && isLocalAuditDemo(env) ? env.DEMO_OTP_CODE : undefined;

export function runtimeConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const profile = env.MAISONAN_RUNTIME_PROFILE || (production ? 'production' : 'local');
  if (production ? !['production', 'online-demo'].includes(profile) : profile !== 'local') {
    throw new Error('MAISONAN_RUNTIME_PROFILE and NODE_ENV are incompatible');
  }
  const port = Number(env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port');
  if (env.DEMO_OTP_ENABLED === 'true' && (!isLocalAuditDemo(env) || !/^\d{4}$/.test(registrationDemoCode(env) ?? ''))) {
    throw new Error('Registration demo OTP requires a four-digit code and a local audit SQLite database');
  }
  if (production) {
    const database = env.MAISONAN_SQLITE_URL;
    if (!database?.startsWith('file:') || !isAbsolute(database.slice(5))) {
      throw new Error('Production requires an absolute MAISONAN_SQLITE_URL on a persistent volume');
    }
    if (!env.MAISONAN_FRONTEND_ORIGINS?.trim()) throw new Error('Production requires exact HTTPS frontend origins');
    if (env.AURELIA_DEMO_MODE === '1') throw new Error('Aurelia local demo OTP cannot run with production cookies');
  }
  if (profile === 'online-demo' && Object.keys(env).some((key) =>
      /^AURELIA_(STRIPE|PAYOS|MOMO|TPBANK)_/.test(key) && env[key]?.trim())) {
    throw new Error('Payment provider credentials are disabled in the online-demo profile');
  }
  return { port, serveFrontend: env.MAISONAN_SERVE_FRONTEND === '1' };
}
