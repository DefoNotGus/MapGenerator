import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/MapGenerator/' : '/',
  test: { environment: 'node', include: ['src/**/*.test.ts'] }
});
