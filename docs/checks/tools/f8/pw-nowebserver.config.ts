import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: '../../../../e2e',
  testMatch: /headers\.spec\.ts/,
  outputDir: '../.pw-results',
  workers: 1,
  reporter: [['list']],
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
