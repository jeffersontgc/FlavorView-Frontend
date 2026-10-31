import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CodegenConfig } from '@graphql-codegen/cli';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

// Every app keeps its own documents and generated types under apps/<app>/graphql
const APPS = ['console', 'admin', 'web'] as const;

const OUTPUT_CONFIG = {
  plugins: ['typescript-operations', 'typed-document-node'],
  config: { enumsAsTypes: true, useTypeImports: true, scalars: { DateTime: 'string' } },
};

type AppName = (typeof APPS)[number];

const isAppName = (value: string): value is AppName => APPS.some((app) => app === value);

// Each app's `codegen` script runs from its own folder and only generates its own types,
// so turbo can run them in parallel; run from the root, every app is generated
const resolveTargetApps = (): readonly AppName[] => {
  const currentFolder = path.basename(process.cwd());
  return isAppName(currentFolder) ? [currentFolder] : APPS;
};

const buildAppOutput = (app: AppName) => [
  path.resolve(rootDir, `apps/${app}/graphql/generated/graphql.ts`),
  { ...OUTPUT_CONFIG, documents: path.resolve(rootDir, `apps/${app}/graphql/**/*.graphql`) },
];

const config: CodegenConfig = {
  schema: path.resolve(rootDir, '../web-be/src/schema.graphql'),
  generates: Object.fromEntries(resolveTargetApps().map(buildAppOutput)),
};

export default config;
