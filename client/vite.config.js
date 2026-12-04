import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server PROXIES every /api request to the Express server on :4000.
// The browser thinks it is talking to one origin (localhost:5173), so we avoid
// CORS headaches in development and the frontend code can use relative URLs.
const apiTarget = process.env.VITE_API_PROXY || 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': apiTarget },
  },
  preview: {
    port: 5173,
    proxy: { '/api': apiTarget },
  },
});
