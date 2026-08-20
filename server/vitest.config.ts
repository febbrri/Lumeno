import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

// vite-tsconfig-paths otomatis baca "paths" dari tsconfig.json (alias "@/*")
// jadi import kayak "@/domain/tenants" di test bisa ke-resolve sama persis
// kayak pas jalan lewat tsx/tsc di source code aslinya.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
