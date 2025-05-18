import type { CodegenConfig } from '@graphql-codegen/cli';
import { loadEnvConfig } from '@next/env';
import env from './env.mjs';

// Load environment variables from .env files
const projectDir = process.cwd();
loadEnvConfig(projectDir);

const config: CodegenConfig = {
  schema: `https://graphql.contentful.com/content/v1/spaces/${env.CONTENTFUL_SPACE_ID}/environments/${env.CONTENTFUL_ENVIRONMENT || 'master'}?access_token=${env.CONTENTFUL_ACCESS_TOKEN}`,
  documents: ['src/lib/graphql/**/*.graphql'],
  overwrite: true,
  generates: {
    'src/lib/__generated/sdk.ts': {
      plugins: ['typescript', 'typescript-operations', 'typescript-graphql-request'],
      config: {
        rawRequest: false, // Set to true if you want to use rawRequest
        // importRequestFunctionFrom: { module: 'graphql-request', name: 'GraphQLClient' } // if you want to provide your own client instance
      },
    },
    'src/lib/__generated/graphql.schema.json': {
      plugins: ['introspection'],
    },
    'src/lib/__generated/graphql.schema.graphql': {
      plugins: ['schema-ast'],
    },
  },
  hooks: {
    afterAllFileWrite: ['prettier --write'],
  },
  ignoreNoDocuments: true, // Necessary if you have no .graphql files yet
};

export default config;
