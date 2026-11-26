import { defineConfig, devices } from '@playwright/test'

// Browser tests run against the built site served by the real room server.
// Build first: `npm run build && npx playwright test`.
const port = Number(process.env.E2E_PORT ?? 4173)

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [{
    name: 'chromium',
    // PLAYWRIGHT_CHANNEL=chrome uses an installed Google Chrome instead of
    // Playwright's own Chromium (`npx playwright install chromium`).
    use: { ...devices['Desktop Chrome'], channel: process.env.PLAYWRIGHT_CHANNEL || undefined },
  }],
  webServer: {
    command: 'node server/index.js',
    url: `http://127.0.0.1:${port}/room.html`,
    env: { PORT: String(port) },
    reuseExistingServer: false,
  },
})
