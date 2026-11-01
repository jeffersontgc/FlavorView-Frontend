import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { makeCameraVideo } from './fixtures/make-camera-video.mjs';
import { cleanUp } from './global-teardown';
import {
  BUILD_TIMEOUT_MS,
  FAKE_DOWNLOAD_FAILURES,
  HOST,
  SERVER_BOOT_TIMEOUT_MS,
  STORAGE_DIR_PREFIX,
} from './support/constants';
import { closeE2ePool, deleteE2eRows, ensureE2eDatabase } from './support/database';
import {
  ADMIN_SERVER_ENTRY,
  AUTH_DIR,
  CAMERA_VIDEO_FILE,
  CONSOLE_SERVER_ENTRY,
  LOGS_DIR,
  WEB_BE_DIR,
  WEB_FE_DIR,
  WEB_SERVER_ENTRY,
} from './support/paths';
import { findFreePort, isHttpOk, runCommand, startNodeServer, waitUntilReady } from './support/processes';
import { readRuntimeStateIfAny, writeRuntimeState, type RuntimeState } from './support/runtime';
import { getE2eDatabaseName, readInternalSecret, readRootCredentials } from './support/web-be-env';

// Builds and boots everything the suite needs, on free ports and against its own database:
// - web-be: `yarn build`, migrations + seed on <POSTGRES_DB>_e2e, then `node --env-file .env dist/main.js`
//   with the fake photogrammetry provider and a temporary local storage;
// - the admin, console and web (public menu) production builds, pointed at that API; plus a second web instance
//   whose API address answers nothing, for the 503 page.
// Set E2E_SKIP_BUILD=1 to reuse the existing builds while iterating on the specs.

const shouldBuild = process.env.E2E_SKIP_BUILD !== '1';
const TYPEORM_CLI = './node_modules/typeorm/cli.js';
const ENV_FILE_FLAG = '--env-file=.env';

// Variables the spawned API gets on top of web-be/.env (process env wins over --env-file). .env itself is
// never edited: the provider there stays whatever the user set
const buildApiEnv = (port: number, storageDir: string): NodeJS.ProcessEnv => ({
  NODE_ENV: 'production',
  PORT: String(port),
  POSTGRES_DB: getE2eDatabaseName(),
  PHOTOGRAMMETRY_PROVIDER: 'fake',
  FAKE_PROVIDER_FAIL: '0',
  FAKE_PROVIDER_DOWNLOAD_FAILURES: String(FAKE_DOWNLOAD_FAILURES),
  SCAN_WORKER_ENABLED: 'true',
  STORAGE_DRIVER: 'local',
  STORAGE_LOCAL_DIR: storageDir,
  STORAGE_LOCAL_PUBLIC_URL: `http://${HOST}:${port}/files`,
});

const prepareDatabase = (): void => {
  const env = { POSTGRES_DB: getE2eDatabaseName(), NODE_ENV: 'production' };
  const redactions = Object.values(readRootCredentials());
  runCommand('node', [ENV_FILE_FLAG, TYPEORM_CLI, 'migration:run', '-d', 'dist/database/data-source.js'], {
    cwd: WEB_BE_DIR,
    env,
    timeoutMs: BUILD_TIMEOUT_MS,
    logFile: join(LOGS_DIR, 'migrations.log'),
    redactions,
  });
  runCommand('node', [ENV_FILE_FLAG, 'dist/database/seed.js'], {
    cwd: WEB_BE_DIR,
    env,
    timeoutMs: BUILD_TIMEOUT_MS,
    logFile: join(LOGS_DIR, 'seed.log'),
    redactions,
  });
};

const getNewestMtimeMs = (directory: string): number =>
  readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .reduce((newest, entry) => Math.max(newest, statSync(join(entry.parentPath, entry.name)).mtimeMs), 0);

// `nest build` wipes dist/ first, which the user's own `nest start --watch` servers run from: only rebuild when
// a source file (or the package manifest) is newer than the last build
const isWebBeBuildFresh = (): boolean => {
  const builtEntry = join(WEB_BE_DIR, 'dist', 'main.js');
  if (!existsSync(builtEntry)) return false;
  const builtAtMs = statSync(builtEntry).mtimeMs;
  const sourcesChangedAtMs = Math.max(getNewestMtimeMs(join(WEB_BE_DIR, 'src')), statSync(join(WEB_BE_DIR, 'package.json')).mtimeMs);
  return sourcesChangedAtMs <= builtAtMs;
};

const buildApps = (): void => {
  if (!shouldBuild) return;
  if (!isWebBeBuildFresh()) {
    runCommand('yarn', ['build'], { cwd: WEB_BE_DIR, timeoutMs: BUILD_TIMEOUT_MS, logFile: join(LOGS_DIR, 'build-web-be.log') });
  }
  runCommand('yarn', ['turbo', 'run', 'build', '--filter=admin', '--filter=console', '--filter=web'], {
    cwd: WEB_FE_DIR,
    timeoutMs: BUILD_TIMEOUT_MS,
    logFile: join(LOGS_DIR, 'build-web-fe.log'),
  });
};

const isGraphqlUp = (graphqlUrl: string) => (): Promise<boolean> =>
  isHttpOk(graphqlUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"query":"{ping}"}' });

const startAstro = (entry: string, port: number, env: NodeJS.ProcessEnv, logName: string): ChildProcess =>
  startNodeServer([entry], {
    cwd: WEB_FE_DIR,
    env: { ...env, HOST, PORT: String(port), NODE_ENV: 'production' },
    logFile: join(LOGS_DIR, logName),
  });

// A crashed earlier run (Ctrl+C before the teardown) may have left rows and a storage folder behind
const removeLeftovers = async (): Promise<void> => {
  const previous = readRuntimeStateIfAny();
  if (previous) rmSync(previous.storageDir, { recursive: true, force: true });
  await deleteE2eRows(readRootCredentials().email, null);
};

const globalSetup = async (): Promise<void> => {
  const startedAt = new Date();
  const runId = `${startedAt.getTime().toString(36)}`;
  mkdirSync(LOGS_DIR, { recursive: true });
  rmSync(AUTH_DIR, { recursive: true, force: true });
  mkdirSync(AUTH_DIR, { recursive: true });

  await makeCameraVideo(CAMERA_VIDEO_FILE);
  await ensureE2eDatabase();
  buildApps();
  prepareDatabase();
  await removeLeftovers();
  await closeE2ePool();

  const apiPort = await findFreePort();
  const adminPort = await findFreePort([apiPort]);
  const consolePort = await findFreePort([apiPort, adminPort]);
  const webPort = await findFreePort([apiPort, adminPort, consolePort]);
  const webApiDownPort = await findFreePort([apiPort, adminPort, consolePort, webPort]);
  // Nothing listens there: the menu of that instance gets a network error from its API
  const deadApiPort = await findFreePort([apiPort, adminPort, consolePort, webPort, webApiDownPort]);
  const apiUrl = `http://${HOST}:${apiPort}`;
  const storageDir = mkdtempSync(join(tmpdir(), STORAGE_DIR_PREFIX));
  const apiLogFile = join(LOGS_DIR, 'api.log');
  const state: RuntimeState = {
    runId,
    startedAt: startedAt.toISOString(),
    apiUrl,
    graphqlUrl: `${apiUrl}/graphql`,
    filesUrl: `${apiUrl}/files`,
    adminUrl: `http://${HOST}:${adminPort}`,
    consoleUrl: `http://${HOST}:${consolePort}`,
    webUrl: `http://${HOST}:${webPort}`,
    webApiDownUrl: `http://${HOST}:${webApiDownPort}`,
    storageDir,
    apiLogFile,
    pids: [],
  };
  writeRuntimeState(state);

  try {
    const api = startNodeServer([ENV_FILE_FLAG, 'dist/main.js'], {
      cwd: WEB_BE_DIR,
      env: buildApiEnv(apiPort, storageDir),
      logFile: apiLogFile,
    });
    state.pids.push(api.pid ?? 0);
    writeRuntimeState(state);

    const astroEnv = {
      FLAVORVIEW_API_URL: state.graphqlUrl,
      FLAVORVIEW_FILES_URL: state.filesUrl,
      FLAVORVIEW_INTERNAL_SECRET: readInternalSecret(),
    };
    const admin = startAstro(ADMIN_SERVER_ENTRY, adminPort, astroEnv, 'admin.log');
    const consoleApp = startAstro(CONSOLE_SERVER_ENTRY, consolePort, astroEnv, 'console.log');
    // Each menu server is its own canonical site, so the share images and the sitemap it names can be fetched
    const web = startAstro(WEB_SERVER_ENTRY, webPort, { ...astroEnv, PUBLIC_SITE_URL: state.webUrl }, 'web.log');
    const webApiDown = startAstro(
      WEB_SERVER_ENTRY,
      webApiDownPort,
      { ...astroEnv, FLAVORVIEW_API_URL: `http://${HOST}:${deadApiPort}/graphql`, PUBLIC_SITE_URL: state.webApiDownUrl },
      'web-api-down.log',
    );
    state.pids.push(admin.pid ?? 0, consoleApp.pid ?? 0, web.pid ?? 0, webApiDown.pid ?? 0);
    writeRuntimeState(state);

    await waitUntilReady('API', api, isGraphqlUp(state.graphqlUrl), SERVER_BOOT_TIMEOUT_MS);
    await waitUntilReady('admin', admin, () => isHttpOk(`${state.adminUrl}/login`), SERVER_BOOT_TIMEOUT_MS);
    await waitUntilReady('console', consoleApp, () => isHttpOk(`${state.consoleUrl}/login`), SERVER_BOOT_TIMEOUT_MS);
    await waitUntilReady('web', web, () => isHttpOk(`${state.webUrl}/favicon.svg`), SERVER_BOOT_TIMEOUT_MS);
    await waitUntilReady('web (API down)', webApiDown, () => isHttpOk(`${state.webApiDownUrl}/favicon.svg`), SERVER_BOOT_TIMEOUT_MS);
  } catch (error) {
    // Playwright skips the teardown when the setup throws: clean up here
    await cleanUp();
    throw error;
  }
};

export default globalSetup;
