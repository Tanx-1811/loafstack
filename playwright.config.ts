import { defineConfig } from '@playwright/test';

const gpu =
  process.platform === 'darwin'
    ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 40_000,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4190',
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: gpu },
    permissions: ['clipboard-read', 'clipboard-write'],
  },
  webServer: {
    command: 'npx vite build && npx vite preview --port 4190 --strictPort',
    port: 4190,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'e2e', testIgnore: /screenshots/ },
    { name: 'screenshots', testMatch: /screenshots/ },
  ],
});
