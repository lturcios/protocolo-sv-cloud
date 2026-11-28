import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 5173 by default (docs); PSV_WEB_PORT overrides it when another dev server already uses it.
const DEFAULT_WEB_PORT = 5173;
const port = Number(process.env['PSV_WEB_PORT'] ?? DEFAULT_WEB_PORT);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port, strictPort: true },
});
