import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { RUNTIME_FILE } from './paths';

// What the global setup started, for the specs (URLs) and the teardown (pids, temp folder). No secrets here

export type RuntimeState = {
  runId: string;
  startedAt: string;
  apiUrl: string;
  graphqlUrl: string;
  filesUrl: string;
  adminUrl: string;
  consoleUrl: string;
  // The public menu (apps/web), and a second instance whose API address answers nothing (the 503 page)
  webUrl: string;
  webApiDownUrl: string;
  storageDir: string;
  apiLogFile: string;
  pids: number[];
};

export const writeRuntimeState = (state: RuntimeState): void => {
  mkdirSync(dirname(RUNTIME_FILE), { recursive: true });
  writeFileSync(RUNTIME_FILE, JSON.stringify(state, null, 2));
};

export const readRuntimeStateIfAny = (): RuntimeState | null =>
  existsSync(RUNTIME_FILE) ? (JSON.parse(readFileSync(RUNTIME_FILE, 'utf8')) as RuntimeState) : null;

let cachedState: RuntimeState | null = null;

export const getRuntime = (): RuntimeState => {
  cachedState ??= readRuntimeStateIfAny();
  if (!cachedState) throw new Error('E2E runtime state missing: run the suite through `yarn e2e`');
  return cachedState;
};
