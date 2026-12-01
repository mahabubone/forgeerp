import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

export default defineConfig({
  plugins: [swc.vite({ tsconfigFile: './tsconfig.json' })],
  test: {
    include: ['test/integration/**/*.spec.ts'],
    setupFiles: ['./test/setup-env.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 30000,
  },
});
