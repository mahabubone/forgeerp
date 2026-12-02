import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

export default defineConfig({
  plugins: [swc.vite({ tsconfigFile: './tsconfig.json' })],
  test: {
    include: ['src/**/*.spec.ts'],
    exclude: ['test/**'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/db/seed.ts', 'src/main.ts'],
      // Unit-only baseline; integration/API/E2E suites exercise service code separately.
      thresholds: { lines: 15, statements: 15, branches: 45, functions: 20 },
    },
  },
});
