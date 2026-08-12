import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * SINGLE_FILE=1 inlines every font and asset as a data URI and
 * emits one CSS chunk, so scripts/singlefile.mjs can fold the
 * whole app into a single self-contained HTML file.
 */
const single = !!process.env.SINGLE_FILE;

export default defineConfig({
  plugins: [react()],
  base: './',
  server: { host: '127.0.0.1', port: 5173 },
  build: {
    target: 'es2022',
    assetsInlineLimit: single ? 10_000_000 : 8192,
    cssCodeSplit: !single,
    outDir: single ? 'dist-single' : 'dist',
  },
});
