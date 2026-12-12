import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const client = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('..', import.meta.url));
const external = process.env.YAKUSOKU_TEST_BASE_URL;
const baseURL = external ?? 'http://127.0.0.1:4175';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  reporter: 'list',
  timeout: 25_000,
  use: {
    baseURL,
    browserName: 'chromium',
    viewport: { width: 1366, height: 768 },
    reducedMotion: 'reduce',
  },
  webServer: external ? undefined : [
    {
      name: 'Rehearsal API',
      command: 'uv run --locked uvicorn server.api:app --host 127.0.0.1 --port 8015 --no-access-log',
      cwd: root,
      env: { YAKUSOKU_OFFLINE: '1' },
      url: 'http://127.0.0.1:8015/api/scenarios',
    },
    {
      name: 'Front desk',
      command: 'npm run dev -- --port 4175',
      cwd: client,
      env: { YAKUSOKU_API_PORT: '8015' },
      url: baseURL,
    },
  ],
});
