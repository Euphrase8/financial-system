import { defineConfig } from '@playwright/test';

// The database address comes from backend/.env and never stands here.
process.loadEnvFile('../backend/.env');
const { TEST_DATABASE_URL = '' } = process.env;
const web = 'http://localhost:4180';

/** Runs the built app and its own API against the test database, in the Edge or Chrome that is installed. */
export default defineConfig({
  testDir: 'e2e',
  workers: 2,
  fullyParallel: true,
  timeout: 40_000,
  use: { baseURL: web, channel: process.env.E2E_BROWSER ?? 'msedge', viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Dar_es_Salaam' },
  webServer: [
    {
      command: 'go run ./cmd/api',
      cwd: '../backend',
      url: 'http://localhost:8190/healthz',
      timeout: 90_000,
      env: { APP_ENV: 'development', PORT: '8190', DATABASE_URL: TEST_DATABASE_URL, ALLOWED_ORIGIN: web },
    },
    { command: 'npx vite build && npx vite preview --port 4180 --strictPort', url: web, timeout: 90_000, env: { DEV_API: 'http://localhost:8190' } },
  ],
});
