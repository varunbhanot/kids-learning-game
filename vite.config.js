import { defineConfig } from 'vite';

// Relative base so the built files play from any folder or web path.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1000 },
  test: { include: ['tests/**/*.test.js'] },
});
