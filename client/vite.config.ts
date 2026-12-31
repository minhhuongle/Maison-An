import { existsSync } from 'node:fs';
import { copyFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { graphicsChunk } from './vite.graphics';
import { staffPaths } from './src/config/staffRoutes';
import {localMail} from './maison-mail.mjs';
import {timelineMail} from './timeline-mail.mjs';

function publicPages(): Plugin {
  return {
    name: 'maisonan-public-pages',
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
      for (const route of [...staffPaths.map(p => p.slice(1)), 'guest', 'guest/service', 'lobby-3d']) {
        const directory = resolve(output, route);
        await mkdir(directory, { recursive: true });
        await copyFile(index, resolve(directory, 'index.html'));
      }
    },
  };
}

export default defineConfig(({ command, mode }) => ({
  base: process.env.VITE_APP_BASE || '/',
  define: {
    __RF_MODELS__: JSON.stringify(['santa_sleigh','reindeer','greenhouse/spring','greenhouse/summer','greenhouse/autumn','greenhouse/winter']
      .filter(id=>existsSync(resolve(__dirname,'public/models',id+'.glb')))),
    __MAISONAN_DEMO_PICKERS__: command === 'serve' && (process.env.VITE_MAISONAN_LOCAL_DEMO ?? process.env.VITE_LUXORA_LOCAL_DEMO) === '1' },
  plugins: [react(), localMail(), timelineMail(), publicPages()],
  server: {
    port: 5173, strictPort: true,
    proxy: {
      '^/api/(auth|v1|guest|aurelia|public)(/|$)': {
        target: loadEnv(mode, process.cwd(), 'PMS_DEV_').PMS_DEV_ORIGIN || process.env.VITE_API_URL || 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: { input: { main: resolve('index.html'), aurelia: resolve('aurelia-saigon/index.html') }, output: { manualChunks: graphicsChunk, onlyExplicitManualChunks: true } },
  },
}));

