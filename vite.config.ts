import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'Cap 5000',
        short_name: 'Cap 5000',
        description: 'Compteur de points pour le jeu du 5000',
        lang: 'fr',
        display: 'standalone',
        theme_color: '#1F6B47',
        background_color: '#1F6B47',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff,woff2}'] },
    }),
  ],
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom', passWithNoTests: true, setupFiles: './src/test-setup.ts' },
});
