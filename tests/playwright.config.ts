import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e', outputDir: '../test-results', fullyParallel: true, workers: 4, timeout: 30_000,
  use: { baseURL: 'http://localhost:4179' },
  webServer: { command: 'npx vite preview --port 4179 --strictPort --bypass-lock', cwd: '..', url: 'http://localhost:4179/de/', reuseExistingServer: false },
  projects: ['chromium', 'firefox', 'webkit'].map(name => ({ name, use: { browserName: name as 'chromium' | 'firefox' | 'webkit' } })),
});
