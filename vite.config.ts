import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: false,
      },
      manifest: {
        name: 'Kora — Offline Open Education',
        short_name: 'Kora',
        description:
          'Offline-first, multilingual open education library for learners everywhere.',
        theme_color: '#E30A17',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,json}'],
        globIgnores: ['**/og-image.png'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            // Match GET requests to public Open Library metadata on *.supabase.co only.
            // Never cache /storage/v1/*, video media, /auth/v1/*, or user-scoped/non-approved queries.
            urlPattern: ({ url, request }) => {
              if (request.method !== 'GET') return false;
              if (!url.hostname.endsWith('.supabase.co')) return false;
              if (url.pathname.startsWith('/storage/v1/')) return false;
              if (url.pathname.startsWith('/auth/v1/')) return false;
              if (request.destination === 'video' || request.destination === 'audio') {
                return false;
              }
              const isPublicCatalogView =
                url.pathname === '/rest/v1/public_videos' ||
                url.pathname === '/rest/v1/topics' ||
                url.pathname === '/rest/v1/languages';
              const isApprovedPublicVideosQuery =
                url.pathname === '/rest/v1/videos' &&
                url.searchParams.get('status') === 'eq.approved' &&
                !url.searchParams.has('teacher_id') &&
                !url.searchParams.has('uploader_id') &&
                !url.searchParams.has('user_id');
              return isPublicCatalogView || isApprovedPublicVideosQuery;
            },
            handler: 'NetworkFirst',
            method: 'GET',
            options: {
              cacheName: 'kora-public-library-metadata',
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
});
