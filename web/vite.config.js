import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// The browser reuses the server's NLU + spoken templates (offline fallback, read-backs).
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@shared': path.resolve(here, '../server') } },
  server: {
    port: 5173,
    fs: { allow: [path.resolve(here, '..')] },
    proxy: { '/api': 'http://localhost:3000', '/s/': 'http://localhost:3000' },
  },
  build: { outDir: path.resolve(here, '../server/public'), emptyOutDir: true, target: 'es2020' },
});
