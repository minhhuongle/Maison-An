import { backup, DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, open, rename, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

async function sha256(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

export async function backupDatabase(source, destination) {
  const entry = await lstat(source);
  if (!entry.isFile() || entry.isSymbolicLink()) throw new Error('Choose a regular SQLite input file');
  const reservation = await open(destination, 'wx', 0o600);
  await reservation.close();
  const temporary = destination + '.partial';
  let from;
  let staged = false;
  try {
    const file = await open(temporary, 'wx', 0o600);
    staged = true;
    await file.close();
    from = new DatabaseSync(source, { readOnly: true });
    await backup(from, temporary);
    const check = new DatabaseSync(temporary, { readOnly: true });
    check.close();
    await rename(temporary, destination);
    return { bytes: (await lstat(destination)).size, sha256: await sha256(destination) };
  } catch (error) {
    await rm(destination, { force: true });
    if (staged) await rm(temporary, { force: true });
    throw error;
  } finally {
    from?.close();
  }
}

if (process.argv[1]?.endsWith('sqlite-backup.mjs')) {
  const [, , source, target] = process.argv;
  if (!source || !target || resolve(source) === resolve(target)) throw new Error('Usage: node sqlite-backup.mjs SOURCE NEW_BACKUP');
  console.log(JSON.stringify(await backupDatabase(resolve(source), resolve(target)), null, 2));
}

