import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { buildDevApiProxy } from './src/config/proxy';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const useDevProxy = env.VITE_USE_DEV_PROXY !== 'false';

  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icon-192x192.png', 'icon-512x512.png', 'assets/**/*'],
        manifest: {
          id: '/',
          name: 'SITAMPAN',
          short_name: 'SITAMPAN',
          description: 'Aplikasi PWA Presensi & Kepegawaian Perumda Air Minum Tirta Kahuripan',
          lang: 'id',
          theme_color: '#B90101',
          background_color: '#F8FAFD',
          scope: '/',
          start_url: '/',
          display: 'standalone',
          orientation: 'portrait',
          categories: ['business', 'productivity'],
          icons: [
            { src: 'icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api-kahuripan/, /^\/firebase-messaging-sw\.js$/],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['firebase-messaging-sw.js'],
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: ({ url }) =>
                url.pathname.startsWith('/api-kahuripan/') || url.pathname.includes('/api/v3/'),
              handler: 'NetworkOnly',
            },
            {
              urlPattern: ({ request, url }) =>
                request.destination === 'image' && url.origin === self.location.origin,
              handler: 'CacheFirst',
              options: {
                cacheName: 'sitampan-images-v1',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 30 * 24 * 60 * 60,
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
          suppressWarnings: true,
        },
      }),
    ],
    server: {
      host: '0.0.0.0',
      port: 3001,
      allowedHosts: ['pwa.tirta-kahuripan.aurorasystem.co.id', 'localhost'],
      proxy: useDevProxy ? buildDevApiProxy(env.VITE_API_BASE_URL) : undefined,
    },
  };
});
