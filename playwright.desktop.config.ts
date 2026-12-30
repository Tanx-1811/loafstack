import { defineConfig } from '@playwright/test';

/** Needs `npm run build` first. Opens real windows, so one at a time. */
export default defineConfig({
  testDir: 'tests/desktop',
  workers: 1,
  timeout: 40_000,
  reporter: 'list',
});
