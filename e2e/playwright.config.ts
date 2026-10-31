import { defineConfig } from '@playwright/test';
import type { DeviceName } from './support/fixtures';
import { CAMERA_VIDEO_FILE } from './support/paths';

// End-to-end suite of the 3D dish scan (`yarn e2e`). The global setup builds and boots its own API, admin and
// console on free ports against a separate database; see global-setup.ts.
// Mobile = Pixel 7 and iPhone 14 emulation on Chromium, whose fake media device plays a dish video as the camera.

const FAKE_CAMERA_ARGS = [
  '--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream',
  `--use-file-for-fake-video-capture=${CAMERA_VIDEO_FILE}`,
];

const MOBILE_TAG = /@mobile/;
const DESKTOP_TAG = /@desktop/;

export default defineConfig<{ deviceName: DeviceName }>({
  testDir: './specs',
  outputDir: './.cache/test-results',
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  // Full captures and the scan pipeline take minutes; two workers keep the API under its per-IP rate limit
  timeout: 6 * 60 * 1000,
  expect: { timeout: 15_000 },
  workers: 2,
  fullyParallel: true,
  retries: 0,
  forbidOnly: true,
  reporter: [['list'], ['html', { outputFolder: './.cache/report', open: 'never' }]],
  use: {
    browserName: 'chromium',
    launchOptions: { args: FAKE_CAMERA_ARGS },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    { name: 'pixel-7', grep: MOBILE_TAG, use: { deviceName: 'Pixel 7' } },
    { name: 'iphone-14', grep: MOBILE_TAG, use: { deviceName: 'iPhone 14' } },
    { name: 'desktop', grep: DESKTOP_TAG, use: { deviceName: 'Desktop Chrome' } },
  ],
});
