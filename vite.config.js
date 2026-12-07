import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { precompute } from './build/precompute.mjs';

const THEME = '#2e3443'; // Dusk canvas (oklch 0.325 0.028 268)
// GitHub Pages serves the app under /<repo>/; CI sets BASE_PATH. Local dev stays at '/'.
const BASE = process.env.BASE_PATH || '/';

// https://vite.dev/config/
export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    precompute({ coastlinePath: fileURLToPath(new URL('./workflows/osm/coastline.json', import.meta.url)) }),
    VitePWA({
      // A new version activates in the background and is picked up on the next
      // launch, never by reloading mid-session (degradation rows D5/D6).
      registerType: 'autoUpdate',
      injectRegister: 'script',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: BASE,
        name: 'Hurghada Resorts',
        short_name: 'Hurghada',
        description: 'Compare Hurghada resorts by location, beach, board and guest type.',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'any', // iPad landscape + split view (spec B12)
        background_color: THEME,
        theme_color: THEME,
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell + hashed data file + lazy chunks are precached → everything works offline.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,json}'],
        navigateFallback: 'index.html',
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Map tiles you have already viewed stay available offline (bounded).
            urlPattern: ({ url }) => url.hostname === 'tile.openstreetmap.org',
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles',
              expiration: { maxEntries: 500, maxAgeSeconds: 7 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false }, // dev server stays SW-free (keeps HMR + tests deterministic)
    }),
  ],
});
