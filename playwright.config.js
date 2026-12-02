import { defineConfig } from '@playwright/test';

// Another preview server may already hold 4173 on a shared machine; E2E_PORT picks another.
const PORT = process.env.E2E_PORT ?? '4173';

export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1180, height: 820 },
    launchOptions: {
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--mute-audio'],
    },
    permissions: ['microphone'],
    video: process.env.EVIDENCE ? { mode: 'on', size: { width: 1180, height: 820 } } : 'off',
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
