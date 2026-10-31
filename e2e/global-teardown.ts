import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { relative, resolve } from 'node:path';
import { STORAGE_DIR_PREFIX } from './support/constants';
import { closeE2ePool, deleteE2eRows } from './support/database';
import { AUTH_DIR } from './support/paths';
import { stopProcessTree } from './support/processes';
import { readRuntimeStateIfAny } from './support/runtime';
import { readRootCredentials } from './support/web-be-env';

// Runs after every run, failed or not: stops the servers the setup started, deletes the rows the suite created
// and removes the temporary storage and the saved sessions. Each step runs even if an earlier one fails

const isOwnStorageDir = (directory: string): boolean => {
  const fromTemp = relative(resolve(tmpdir()), resolve(directory));
  return !fromTemp.startsWith('..') && fromTemp.startsWith(STORAGE_DIR_PREFIX) && !fromTemp.includes('/') && !fromTemp.includes('\\');
};

const runStep = async (name: string, step: () => Promise<unknown> | unknown, errors: string[]): Promise<void> => {
  try {
    await step();
  } catch (error) {
    errors.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
};

export const cleanUp = async (): Promise<void> => {
  const state = readRuntimeStateIfAny();
  const errors: string[] = [];
  if (state) {
    for (const pid of state.pids.filter(Boolean)) await runStep(`stop ${pid}`, () => stopProcessTree(pid), errors);
    await runStep('rows', () => deleteE2eRows(readRootCredentials().email, new Date(state.startedAt)), errors);
    await runStep('storage', () => {
      if (isOwnStorageDir(state.storageDir)) rmSync(state.storageDir, { recursive: true, force: true });
    }, errors);
  }
  await runStep('sessions', () => rmSync(AUTH_DIR, { recursive: true, force: true }), errors);
  await runStep('pool', () => closeE2ePool(), errors);
  if (errors.length > 0) throw new Error(`E2E teardown incomplete: ${errors.join(' | ')}`);
};

export default cleanUp;
