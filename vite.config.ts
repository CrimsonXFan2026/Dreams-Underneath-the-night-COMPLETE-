import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command }) => {
  const hmrDisabled = process.env.DISABLE_HMR === 'true';
  const pwaManifest = {
    id: '/',
    name: 'Dreams: Underneath the night |COMPLETE|',
    short_name: 'Dreams',
    description:
      'A 3D survival horror security office & open-town roleplay game with multiplayer, vehicles, and fullscreen landscape support.',
    theme_color: '#030304',
    background_color: '#030304',
    display: 'fullscreen' as const,
    display_override: ['fullscreen', 'standalone'] as ('fullscreen' | 'standalone')[],
    orientation: 'landscape' as const,
    start_url: '/',
    scope: '/',
    icons: [
      {
        src: './pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: './pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: './pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };

  return {
    base: command === 'build' ? './' : '/',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: pwaManifest,
        workbox: {
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        // vite-plugin-pwa's dev SW registration calls import.meta.hot.send(), which throws
        // in @vite/client when HMR is disabled (DISABLE_HMR=true). Keep full SW active
        // in production builds and whenever HMR is enabled.
        devOptions: {
          enabled: !hmrDisabled,
          type: 'module',
        },
      }),
      // When HMR is disabled in dev preview, still serve the Web App Manifest cleanly
      // without injecting vite-plugin-pwa's HMR-dependent registerDevSW script.
      ...(command === 'serve' && hmrDisabled
        ? [
            {
              name: 'serve-pwa-manifest-no-hmr',
              apply: 'serve' as const,
              configureServer(server: {
                middlewares: {
                  use: (
                    path: string,
                    handler: (
                      req: unknown,
                      res: {
                        setHeader: (name: string, value: string) => void;
                        end: (body: string) => void;
                      }
                    ) => void
                  ) => void;
                };
              }) {
                const body = JSON.stringify(pwaManifest);
                server.middlewares.use('/manifest.webmanifest', (_req, res) => {
                  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
                  res.end(body);
                });
              },
              transformIndexHtml(html: string) {
                if (html.includes('rel="manifest"')) return html;
                return html.replace(
                  '</head>',
                  '    <link rel="manifest" href="/manifest.webmanifest" />\n  </head>'
                );
              },
            },
          ]
        : []),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
