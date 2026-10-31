import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname } from 'node:path';
import { HOST, RESERVED_PORTS } from './constants';

// Child processes of the global setup: builds, the API and the two Astro servers

const IS_WINDOWS = process.platform === 'win32';
const POLL_INTERVAL_MS = 500;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const pickEphemeralPort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, HOST, () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });

// A free port that is none of the user's own servers
export const findFreePort = async (taken: readonly number[] = []): Promise<number> => {
  for (;;) {
    const port = await pickEphemeralPort();
    if (port && !RESERVED_PORTS.has(port) && !taken.includes(port)) return port;
  }
};

export type CommandOptions = {
  cwd: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs: number;
  logFile: string;
  // Values replaced in the log (the seeder echoes the root email)
  redactions?: readonly string[];
};

const REDACTED = '<redacted>';

const redact = (text: string, redactions: readonly string[]): string =>
  redactions.filter(Boolean).reduce((result, secret) => result.split(secret).join(REDACTED), text);

// Runs a build command to completion; its output goes to a log file
export const runCommand = (
  command: string,
  args: readonly string[],
  { cwd, env, timeoutMs, logFile, redactions = [] }: CommandOptions,
): void => {
  mkdirSync(dirname(logFile), { recursive: true });
  const result = spawnSync(command, args, {
    cwd,
    env: { ...process.env, ...env },
    shell: IS_WINDOWS,
    timeout: timeoutMs,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  createWriteStream(logFile).end(redact(`${result.stdout ?? ''}\n${result.stderr ?? ''}`, redactions));
  if (result.status !== 0) {
    throw new Error(`"${command} ${args.join(' ')}" failed in ${cwd} (exit ${result.status}); see ${logFile}`);
  }
};

export type ServerOptions = { cwd: string; env: NodeJS.ProcessEnv; logFile: string };

// Long-running node server; stdout and stderr go to its log file
export const startNodeServer = (args: readonly string[], { cwd, env, logFile }: ServerOptions): ChildProcess => {
  mkdirSync(dirname(logFile), { recursive: true });
  const log = createWriteStream(logFile);
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout?.pipe(log);
  child.stderr?.pipe(log);
  return child;
};

export type ReadinessCheck = () => Promise<boolean>;

export const waitUntilReady = async (name: string, child: ChildProcess, isReady: ReadinessCheck, timeoutMs: number): Promise<void> => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`${name} exited during boot (code ${child.exitCode})`);
    if (await isReady().catch(() => false)) return;
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error(`${name} was not ready after ${timeoutMs} ms`);
};

export const isHttpOk = async (url: string, init?: RequestInit): Promise<boolean> => {
  const response = await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(5000) });
  return response.status < 500;
};

const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

// Stops a process started by the setup, with its children (the API's worker threads and Python packager)
export const stopProcessTree = async (pid: number): Promise<void> => {
  if (!isAlive(pid)) return;
  if (IS_WINDOWS) spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
  else process.kill(pid, 'SIGTERM');
  for (let attempt = 0; attempt < 20 && isAlive(pid); attempt++) await sleep(250);
  if (isAlive(pid)) process.kill(pid, 'SIGKILL');
};
