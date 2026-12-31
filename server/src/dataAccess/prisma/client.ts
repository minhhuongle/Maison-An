import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';

const configured = process.env.MAISONAN_SQLITE_URL;
if (process.env.NODE_ENV === 'production' && !configured) throw new Error('Set MAISONAN_SQLITE_URL to a database on persistent storage');

if (configured && !configured.startsWith('file:')) throw new Error('MAISONAN_SQLITE_URL must use the file: protocol');

const file = (configured || 'file:./dev.db').slice(5).split('?')[0];
const location = resolve(__dirname, '../../../prisma', file);
if (!file || !existsSync(location)) {
  throw new Error('SQLite database missing. Check MAISONAN_SQLITE_URL before starting Maison An.');
}
export const prisma = new PrismaClient({ datasourceUrl: configured || 'file:./dev.db' });

