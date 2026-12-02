import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// En GitHub Pages la app vive en https://<usuario>.github.io/nucleo/ → BASE_PATH=/nucleo/
// (lo pone el workflow de deploy). En local es "/".
const base = process.env.BASE_PATH ?? '/'

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate', // al publicar una versión nueva, la app se actualiza sola
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Núcleo',
        short_name: 'Núcleo',
        description: 'Tus gastos, ahorros y deudas, en PC y celular, con o sin internet.',
        lang: 'es-MX',
        theme_color: '#06050b',
        background_color: '#06050b',
        display: 'standalone',
        orientation: 'any', // se puede usar acostado (horizontal) o parado
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        globIgnores: ['**/*cyrillic*', '**/*vietnamese*', '**/*greek*'], // alfabetos que la app no usa
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    // React + Framer Motion + Dexie juntos pesan ~540 kB (≈175 kB comprimido); Firebase va aparte.
    chunkSizeWarningLimit: 700,
  },
  server: {
    host: true, // para abrirlo desde el celular en la misma red Wi-Fi
  },
  preview: {
    host: true,
  },
})
