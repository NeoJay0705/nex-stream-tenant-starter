import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    env: { MOCK_DRIFT: '0' },
    testTimeout: 15000,
  },
});
