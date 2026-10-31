import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CodegenConfig } from '@graphql-codegen/cli';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

const config: CodegenConfig = {
  schema: path.resolve(rootDir, '../web-be/src/schema.graphql'),
  documents: path.resolve(rootDir, 'apps/console/graphql/**/*.graphql'),
  generates: {
    [path.resolve(rootDir, 'apps/console/graphql/generated/graphql.ts')]: {
      plugins: ['typescript-operations', 'typed-document-node'],
      config: { enumsAsTypes: true, useTypeImports: true, scalars: { DateTime: 'string' } },
    },
  },
};

export default config;
