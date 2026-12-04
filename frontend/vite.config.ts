import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      includeAssets: ['logo.jpg', 'app-icon-header.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Astromaitreyi',
        short_name: 'Astromaitreyi',
        description: 'Book calm, private calls with astrologers.',
        start_url: '/',
        display: 'standalone',
        background_color: '#0E0B07',
        theme_color: '#0E0B07',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      registerType: 'autoUpdate',
      // Serve the manifest and service worker on `npm run dev` too, so the install banner can appear there.
      devOptions: { enabled: true, suppressWarnings: true },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{css,html,js,woff2}'],
        globIgnores: [
          '**/RichBlogEditor-*.js',
          '**/OwnerPage-*.js',
          '**/AstrologerPage-*.js',
          '**/AstrologerBlogs-*.js',
          '**/astrologer-*.js',
        ],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          /^\/api(?:\/|$)/,
          /^\/ws(?:\/|$)/,
          /^\/call(?:\/|$)/,
          /^\/astrologer\/call(?:\/|$)/,
          /(?:^|\/)(?:payment|payments|razorpay)(?:\/|$)/i,
        ],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
      '/ws': {
        target: 'ws://localhost:3000',
        ws: true,
      },
    },
  },
})
