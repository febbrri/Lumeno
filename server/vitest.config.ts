import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      // Secret khusus test run, gak pernah dipakai app beneran. authMiddleware.ts
      // sekarang wajib JWT_SECRET diset (lihat server/.env.example untuk production).
      JWT_SECRET: 'vitest-only-secret-do-not-use-in-production-32chars-min',
    },
  },
});
