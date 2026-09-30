import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      JWT_SECRET: 'vitest-only-secret-do-not-use-in-production-32chars-min',
      // Kosong = test gak pernah nyambung ke Redis beneran, walau .env dev punya REDIS_URL.
      REDIS_URL: '',
    },
  },
});
