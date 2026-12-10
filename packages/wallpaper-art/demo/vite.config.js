import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const src = fileURLToPath(new URL('../src', import.meta.url));

// Build the package from source so the demo needs no separate `dist/` step.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^wallpaper-art\/react$/, replacement: `${src}/react/index.ts` },
      { find: /^wallpaper-art$/, replacement: `${src}/index.ts` },
    ],
    dedupe: ['react', 'react-dom'],
  },
  server: {
    fs: { allow: ['..'] },
  },
});
