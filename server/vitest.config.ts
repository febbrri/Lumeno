import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      JWT_SECRET: 'vitest-only-secret-do-not-use-in-production-32chars-min',
      REDIS_URL: '',
      DATABASE_URL: '',
      STRAPI_URL: '',
      STRAPI_API_TOKEN: '',
    },
  },
});
