import path from 'node:path';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
  resolve: {
    dedupe: ['react', 'react-dom', 'react-aria', 'react-aria-components', 'react-stately'],
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
