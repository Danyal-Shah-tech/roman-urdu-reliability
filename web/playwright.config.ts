import { defineConfig, devices } from '@playwright/test';

// Starts the engine and the built site, then uses them the way a visitor would.
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    { command: 'python -m uvicorn main:app --port 8000 --log-level warning', cwd: '../engine', url: 'http://127.0.0.1:8000/api/decide', reuseExistingServer: !process.env.CI },
    { command: 'npm run start', url: 'http://localhost:3000', reuseExistingServer: !process.env.CI },
  ],
});
