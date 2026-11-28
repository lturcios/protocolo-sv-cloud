import { defineConfig, devices } from '@playwright/test';

import { API_PORT, API_TEST_ENV, E2E_WEB_URL, WEB_PORT } from './e2e.env.js';

const isCI = Boolean(process.env['CI']);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: E2E_WEB_URL,
    trace: 'retain-on-failure',
  },
  // docs/12: the three reference viewports.
  projects: [
    {
      name: 'desktop-1280',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'tablet-768',
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 }, hasTouch: true },
    },
    {
      name: 'mobile-360',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 360, height: 740 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  // Built artifacts from `turbo run e2e` (dependsOn ^build). The API runs in test mode with its
  // own environment; readiness is the open port because /health may be 503 without services.
  webServer: [
    {
      command: 'node dist/main.js',
      cwd: '../apps/api',
      port: API_PORT,
      env: API_TEST_ENV,
      reuseExistingServer: !isCI,
      timeout: 60_000,
    },
    {
      command: `pnpm exec vite preview --port ${String(WEB_PORT)} --strictPort`,
      cwd: '../apps/web',
      url: E2E_WEB_URL,
      reuseExistingServer: !isCI,
      timeout: 60_000,
    },
  ],
});
