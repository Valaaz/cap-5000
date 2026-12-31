import { defineConfig } from 'vitest/config';

// Tests that need the Firebase emulator: run with `npm run test:rules`.
export default defineConfig({
  test: { include: ['rules/**/*.test.ts'], environment: 'node', fileParallelism: false },
});
