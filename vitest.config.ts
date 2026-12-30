import { defineConfig } from 'vitest/config';

// Everything under test is plain TypeScript, so no DOM is needed.
export default defineConfig({
  test: { environment: 'node', include: ['tests/unit/**/*.test.ts'] },
});
