import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function overlockServiceWorkerPlugin(): Plugin {
  return {
    name: 'overlock-sw-precache',
    apply: 'build',
    writeBundle(options, bundle) {
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve('dist');
      const swPath = path.join(outDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const emittedAssets = Object.keys(bundle)
        .filter(
          (file) =>
            /\.(js|css|webp|png|svg|woff2?)$/i.test(file) &&
            !file.includes('admin-chunk') &&
            !file.includes('admin-finanzas-chunk')
        )
        .map((file) => `/${file.replace(/^\/+/, '')}`);

      const staticPublicAssets = [
        '/index.html',
        '/manifest.json',
        '/assets/emblema-192.png',
        '/assets/emblema-circular.png',
        '/assets/emblema-circular.webp',
        '/assets/bg-newspaper-dark.webp',
        '/assets/logo-horizontal.webp',
      ];

      const precacheList = Array.from(
        new Set([...staticPublicAssets, ...emittedAssets])
      );
      const version = Date.now().toString(36);

      const rawSw = fs.readFileSync(swPath, 'utf-8');
      const updatedSw = rawSw
        .replace('__OVERLOCK_CACHE_VERSION__', version)
        .replace('__OVERLOCK_PRECACHE_PLACEHOLDER__', JSON.stringify(precacheList));

      fs.writeFileSync(swPath, updatedSw, 'utf-8');
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), overlockServiceWorkerPlugin()],
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/react-dom') ||
            id.includes('node_modules/react-router') ||
            id.includes('node_modules/react/')
          ) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/@supabase')) {
            return 'supabase-vendor';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'icons-vendor';
          }
          if (
            id.includes('/src/features/finanzas/') ||
            id.includes('node_modules/dexie')
          ) {
            return 'admin-finanzas-chunk';
          }
          if (
            id.includes('/src/pages/admin/') ||
            id.includes('/src/components/admin/') ||
            id.includes('browser-image-compression') ||
            id.includes('/src/services/imageStorage')
          ) {
            return 'admin-chunk';
          }
        },
      },
    },
  },
});
