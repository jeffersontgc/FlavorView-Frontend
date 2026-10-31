import { readFileSync } from 'node:fs';
import { E2E_DATABASE_SUFFIX } from './constants';
import { WEB_BE_ENV_FILE } from './paths';

// Reads web-be/.env at runtime. Values (root credentials, database password) stay in memory: never printed,
// never written to a file or a report

const COMMENT_PREFIX = '#';
const QUOTES_PATTERN = /^["']|["']$/g;

const parseEnvFile = (content: string): Record<string, string> =>
  Object.fromEntries(
    content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith(COMMENT_PREFIX) && line.includes('='))
      .map((line) => {
        const separatorIndex = line.indexOf('=');
        return [line.slice(0, separatorIndex).trim(), line.slice(separatorIndex + 1).trim().replace(QUOTES_PATTERN, '')];
      }),
  );

let cachedEnv: Record<string, string> | null = null;

const readWebBeEnv = (): Record<string, string> => {
  cachedEnv ??= parseEnvFile(readFileSync(WEB_BE_ENV_FILE, 'utf8'));
  return cachedEnv;
};

const requireValue = (name: string): string => {
  const value = readWebBeEnv()[name];
  if (!value) throw new Error(`web-be/.env has no ${name}`);
  return value;
};

// Shared by the API and the Astro servers so the API trusts the end-user IP they forward
export const readInternalSecret = (): string => requireValue('FLAVORVIEW_INTERNAL_SECRET');

export type RootCredentials = { email: string; password: string };

export const readRootCredentials = (): RootCredentials => ({
  email: requireValue('ROOT_USER_EMAIL'),
  password: requireValue('ROOT_USER_PASSWORD'),
});

export type DatabaseSettings = { host: string; port: number; user: string; password: string; database: string };

// The user's database name, only used to derive the E2E one and to connect to the server
export const readServerDatabaseSettings = (): DatabaseSettings => {
  const env = readWebBeEnv();
  return {
    host: env.POSTGRES_HOST || 'localhost',
    port: Number(env.POSTGRES_PORT || 5432),
    user: requireValue('POSTGRES_USER'),
    password: env.POSTGRES_PASSWORD ?? '',
    database: requireValue('POSTGRES_DB'),
  };
};

export const getE2eDatabaseName = (): string => `${readServerDatabaseSettings().database}${E2E_DATABASE_SUFFIX}`;

export const readE2eDatabaseSettings = (): DatabaseSettings => ({
  ...readServerDatabaseSettings(),
  database: getE2eDatabaseName(),
});
