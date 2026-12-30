import { defineConfig } from '@playwright/test';

const gpu =
  process.platform === 'darwin'
    ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

const chrome = {
  browserName: 'chromium' as const,
  launchOptions: { args: gpu },
  permissions: ['clipboard-read', 'clipboard-write'],
};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 40_000,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5191',
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command:
      'npx vite build --outDir node_modules/.e2e && npx vite preview --outDir node_modules/.e2e --port 5191 --strictPort',
    port: 5191,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'e2e', testIgnore: /screenshots/, use: chrome },
    // The Mac app shows its pages with WebKit.
    { name: 'webkit', testIgnore: /screenshots/, use: { browserName: 'webkit' } },
    { name: 'screenshots', testMatch: /screenshots/, use: chrome },
  ],
});
