import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In development every request to /api goes to the Flask API (api/run.py).
// Change the target with VITE_API_PROXY in web/.env.local if the API runs elsewhere.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      port: 5173,
      open: true,
      proxy: {
        '/api': { target: env.VITE_API_PROXY || 'http://127.0.0.1:5000', changeOrigin: true },
      },
    },
  };
});
