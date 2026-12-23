import { defineConfig } from 'vite';
export default defineConfig({
  root: 'src/client', base: './', publicDir: false,
  build: { outDir: '../../dist/renderer', emptyOutDir: true, target: 'chrome140', modulePreload: false, chunkSizeWarningLimit: 6000, sourcemap: false, assetsInlineLimit: 0 },
});
