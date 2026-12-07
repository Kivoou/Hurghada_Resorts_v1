// @ts-check
import { defineConfig, devices } from '@playwright/test';

// PWA project mirrors the deployed base path (GitHub Pages: /<repo>/) when BASE_PATH is set.
const PWA_BASE = process.env.BASE_PATH || '/';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'off',
  },
  projects: [
    {
      // Playwright has no iPhone 17 Pro Max descriptor; 13 Pro Max is the closest
      // shipped profile (428x926 CSS px, DPR 3, touch, mobile UA).
      name: 'iphone',
      testIgnore: /pwa\.spec\.js/,
      use: { ...devices['iPhone 13 Pro Max'], browserName: 'chromium' },
    },
    {
      // Service worker only exists in the production build → separate server.
      name: 'iphone-pwa',
      testMatch: /pwa\.spec\.js/,
      use: { ...devices['iPhone 13 Pro Max'], browserName: 'chromium', baseURL: `http://localhost:4173${PWA_BASE}` },
    },
  ],
  webServer: [
    {
      command: 'npm run dev -- --port 5173 --strictPort',
      port: 5173,
      env: { BASE_PATH: '/' }, // UI tests run at the root; only the PWA project mirrors the Pages base
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'npm run build && npm run preview -- --port 4173 --strictPort',
      port: 4173,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
