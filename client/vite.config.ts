import { copyFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { graphicsChunk } from './vite.graphics';
import {localMail} from './maison-mail.mjs';
import {timelineMail} from './timeline-mail.mjs';

function publicPages(): Plugin {
  return {
    name: 'luxora-public-pages',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (/^\/aurelia-saigon\/?(?:\?|$)/.test(req.url ?? '')) {
          req.url = req.url!.replace(/^\/aurelia-saigon\/?/, '/aurelia-saigon/index.html');
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (/^\/aurelia-saigon\/?(?:\?|$)/.test(req.url ?? '')) {
          req.url = req.url!.replace(/^\/aurelia-saigon\/?/, '/aurelia-saigon/index.html');
        }
        next();
      });
    },
    async writeBundle(options) {
      if (!options.dir) return;
      const output = options.dir, index = resolve(output, 'index.html');
      await copyFile(index, resolve(output, '404.html'));
      for (const route of ['app', 'luxora', 'login', 'welcome', 'register', 'setup', 'guest', 'guest/service', 'lobby-3d']) {
        const directory = resolve(output, route);
        await mkdir(directory, { recursive: true });
        await copyFile(index, resolve(directory, 'index.html'));
      }
    },
  };
}

export default defineConfig(({ command }) => ({
  base: process.env.VITE_APP_BASE || '/',
  define: { __LUXORA_DEMO_PICKERS__: command === 'serve' && process.env.VITE_LUXORA_LOCAL_DEMO === '1' },
  plugins: [react(), localMail(), timelineMail(), publicPages()],
  server: { port: 5173, strictPort: true },
  build: {
    rollupOptions: { input: { main: resolve('index.html'), aurelia: resolve('aurelia-saigon/index.html') }, output: { manualChunks: graphicsChunk, onlyExplicitManualChunks: true } },
  },
}));

