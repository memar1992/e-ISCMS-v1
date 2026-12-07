import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig({
  root,
  envDir: fileURLToPath(new URL('../..', import.meta.url)),
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/@supabase/')) return 'supabase';
          if (id.includes('/node_modules/zod/')) return 'validation';
        },
      },
    },
  },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:5174' } },
});
