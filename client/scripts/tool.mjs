// Resolve the local or workspace CLI without a .cmd shim (Windows paths may contain &).
import {createRequire} from 'node:module';
import {dirname, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const require = createRequire(import.meta.url);
const [, , command, ...args] = process.argv;
const tools = {tsc: ['typescript','tsc'], vite: ['vite','vite']};
const [pkg, bin] = tools[command];
const manifest = require.resolve(pkg + '/package.json');
const entry = resolve(dirname(manifest), require(manifest).bin[bin]);
const run = spawnSync(process.execPath,[entry,...args],{stdio:'inherit'});
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
