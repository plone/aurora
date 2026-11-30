import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: [
    'packages/*/acceptance/tests/**/*.{spec,test}.{ts,tsx}',
    'apps/*/acceptance/tests/**/*.{spec,test}.{ts,tsx}',
  ],
  // Ignore ephemeral git worktrees (e.g. `.codex/worktrees/*`), whose duplicate
  // test copies would otherwise be collected and fail to resolve dependencies.
  testIgnore: ['**/.codex/**', '**/node_modules/**'],
  outputDir: 'playwright/results',
  // Disable parallel tests to avoid conflicts creating/deleting content
  workers: 1,
  // Fail the build on CI if you accidentally left test.only in the source code.
  forbidOnly: !!process.env.CI,
  // Retry on CI only.
  retries: process.env.CI ? 3 : 0,
  timeout: 10_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
    browserName: 'chromium',
    viewport: { width: 1280, height: 720 },
    trace: 'retain-on-failure',
    // Use video only while debugging CI
    // video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // The token contract of @plone/theming: only with the app built the same
    // way, so a default run never picks them up.
    ...(process.env.PLONE_NO_AGAVE
      ? [
          {
            name: 'no-agave',
            testMatch:
              'packages/*/acceptance/no-agave/**/*.{spec,test}.{ts,tsx}',
            use: { ...devices['Desktop Chrome'] },
          },
        ]
      : []),
    ...(process.env.PLONE_PLAIN_THEME
      ? [
          {
            name: 'plain-theme',
            testMatch:
              'packages/*/acceptance/plain-theme/**/*.{spec,test}.{ts,tsx}',
            use: { ...devices['Desktop Chrome'] },
          },
        ]
      : []),
    ...(process.env.PLONE_XMAS_THEME
      ? [
          {
            name: 'xmas-theme',
            testMatch:
              'packages/xmas-theme/acceptance/**/*.{spec,test}.{ts,tsx}',
            use: { ...devices['Desktop Chrome'] },
          },
        ]
      : []),
  ],
  snapshotPathTemplate:
    '{testDir}/__screenshots__/{testFilePath}/{arg}{-projectName}{ext}',
});
