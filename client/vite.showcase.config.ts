import { copyFile, mkdir, rename } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { graphicsChunk } from './vite.graphics';
import {localMail} from './maison-mail.mjs';
import {timelineMail} from './timeline-mail.mjs';

const assets = [
  'fonts/OFL-inter.txt',
  'fonts/OFL-plus-jakarta-sans.txt',
  'hospitality/aurelia-grand-entry-640.webp',
  'hospitality/aurelia-grand-entry-1120.webp',
  'hospitality/aurelia-grand-entry-1600.webp',
  'hospitality/aurelia-saigon-hero.jpg',
  'aurelia-saigon/public/aurelia-afternoon-tea.jpg',
  'showcase/aurelia-architecture-v4.webp',
  'models/lamproundfloor.glb',
  'models/loungechair.glb',
  'models/plantsmall2.glb',
  'models/NOTICE.md',
];

function showcaseOutput(): Plugin {
  return {
    name: 'maisonan-approved-showcase-output',
    async writeBundle(options) {
      const output = resolve(options.dir ?? 'dist-showcase');
      const index = resolve(output, 'index.html');
      await rename(resolve(output, 'showcase.html'), index);
      await copyFile(index, resolve(output, '404.html'));
      await mkdir(resolve(output, 'lobby-3d'), { recursive: true });
      await copyFile(index, resolve(output, 'lobby-3d/index.html'));
      await Promise.all(assets.map(async (file) => {
        const target = resolve(output, file);
        await mkdir(dirname(target), { recursive: true });
        await copyFile(resolve('public', file), target);
      }));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_SHOWCASE_');
  const base = env.VITE_SHOWCASE_BASE || '/';
  if (!/^\/(?:[\w.-]+\/)*$/.test(base) || base.split('/').some((part) => part === '.' || part === '..')) {
    throw new Error('VITE_SHOWCASE_BASE must be a rooted path such as /portfolio/');
  }
  for (const key of ['VITE_SHOWCASE_PMS_URL', 'VITE_SHOWCASE_AURELIA_URL']) {
    if (!env[key]) continue;
    const url = new URL(env[key]);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
        /^(localhost|127\.|0\.|\[|.*\.localhost)/i.test(url.hostname)) {
      throw new Error(key + ' must be a public HTTPS link without credentials or query parameters');
    }
  }
  return {
    base, plugins: [react(), localMail(), timelineMail(), showcaseOutput()], publicDir: false,
    build: {
      outDir: 'dist-showcase', emptyOutDir: true,
      rollupOptions: { input: resolve('showcase.html'), output: { manualChunks: graphicsChunk, onlyExplicitManualChunks: true } },
    },
  };
});

