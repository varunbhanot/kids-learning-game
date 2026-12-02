import { defineConfig } from '@playwright/test';

// Another checkout may be serving 4173; PORT lets two runs share one machine.
const PORT = process.env.PORT ?? '4173';

export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1180, height: 820 },
    launchOptions: {
      args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
    permissions: ['microphone'],
    video: process.env.EVIDENCE ? { mode: 'on', size: { width: 1180, height: 820 } } : 'off',
  },
  webServer: {
    command: `${process.env.SKIP_BUILD ? '' : 'npm run build && '}npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !!process.env.SKIP_BUILD,
    // The build can take far longer than two minutes on a busy computer.
    timeout: Number(process.env.WEB_TIMEOUT ?? 120_000),
  },
});
