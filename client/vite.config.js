import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Forward /api calls to the Express server in development
      '/api': {
        target: 'http://35.154.185.245/api',
        changeOrigin: true,
      },
    },
  },
});
