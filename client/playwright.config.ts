import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const external = process.env.YAKUSOKU_TEST_BASE_URL;
const testPort = 4175;
const baseURL = external ?? 'http://127.0.0.1:' + testPort;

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
  webServer: external ? undefined : {
    name: 'Fixture desk',
    command: 'uv run --locked python scripts/dev.py --app tests.browser_app:app --port ' + testPort,
    cwd: root,
    env: { YAKUSOKU_OFFLINE: '1' },
    url: baseURL + '/api/scenarios',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 9000 },
  },
});
