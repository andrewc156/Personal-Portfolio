// Checker-only: run e2e/shell.spec.ts theme tests in WebKit against an already-running preview on 4321.
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: '../../../e2e',
  outputDir: '../../../test-results/issue50-webkit',
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4321' },
  projects: [{ name: 'webkit', testMatch: '**/shell.spec.ts', use: { ...devices['Desktop Safari'] } }],
});
