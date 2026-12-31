import assert from 'node:assert/strict';
import { readdir, readFile, stat, lstat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const root = resolve('dist-showcase');
const approved = /^(assets\/Chieu_Dong_Khoi-[\w-]+\.mp3|fonts\/OFL-(?:inter|plus-jakarta-sans)\.txt|index\.html|404\.html|lobby-3d\/index\.html|assets\/[\w.-]+\.(js|css|woff2)|hospitality\/aurelia-(?:grand-entry-(?:640|1120|1600)\.webp|saigon-hero\.jpg)|aurelia-saigon\/public\/aurelia-afternoon-tea\.jpg|showcase\/aurelia-architecture-v4\.webp|models\/(?:lamproundfloor\.glb|loungechair\.glb|plantsmall2\.glb|NOTICE\.md))$/;
const base = process.env.VITE_SHOWCASE_BASE || '/';
let checked = 0;
async function walk(folder = '') {
  for (const entry of await readdir(join(root, folder), { withFileTypes: true })) {
    const file = folder + entry.name;
    assert.ok(!entry.isSymbolicLink(), 'Unexpected symlink ' + file);
    if (entry.isDirectory()) { await walk(file + '/'); continue; }
    assert.match(file, approved, 'File outside the Pages allowlist');
    if (entry.name.endsWith('.html')) {
      const html = await readFile(join(root, file), 'utf8');
      assert.doesNotMatch(html, /https:\/\/fonts\.(?:gstatic|googleapis)\.com/);
      const urls = [...html.matchAll(/(?:src|href)="(\/[^"]+\/assets\/[^"]+|\/assets\/[^"]+)"/g)].map((match) => match[1]);
      assert.ok(urls.length > 0 && urls.every((url) => url.startsWith(base + 'assets/')), 'Invalid project base in ' + file);
      for (const url of urls) assert.ok((await stat(join(root, url.slice(base.length)))).isFile());
    } else if (entry.name.endsWith('.js')) {
      const code = await readFile(join(root, file), 'utf8');
      assert.ok(!/\/api\/(auth|aurelia|v1|guest)|localhost:3001|DEMO_ACCOUNTS|MAISONAN_JWT_SECRET/.test(code), 'Business application included in the showcase bundle');
    }
    checked++;
  }
}
await walk();
for (const path of ['index.html', '404.html', 'lobby-3d/index.html', 'showcase/aurelia-architecture-v4.webp']) {
  assert.ok((await lstat(join(root, path))).isFile(), 'Missing required showcase file ' + path);
}
console.log('Validated', checked, 'approved showcase files at', base);

