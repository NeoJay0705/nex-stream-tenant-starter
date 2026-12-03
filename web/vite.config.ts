import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const MOCK = process.env.API_ORIGIN ?? 'http://localhost:4010';

// Same origin for the app and the API (cookies, no CORS): the dev server proxies /v1 and /media.
const proxy = {
  '/v1': { target: MOCK, changeOrigin: false },
  '/media': { target: MOCK, changeOrigin: false },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // hls.js is imported on demand; pre-bundle it so the dev server never reloads mid-test.
  optimizeDeps: { include: ['hls.js'] },
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 5173, strictPort: true, proxy },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
