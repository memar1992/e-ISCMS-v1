import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  timeout: 35_000,
  expect: { timeout: 8_000 },
  use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:5173', trace: 'retain-on-failure' },
  webServer: [
    { command: 'pnpm dev:api', url: 'http://127.0.0.1:5174/api/v1/health', reuseExistingServer: true },
    {
      command: 'pnpm dev --host 127.0.0.1 --strictPort',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: true,
    },
  ],
});
