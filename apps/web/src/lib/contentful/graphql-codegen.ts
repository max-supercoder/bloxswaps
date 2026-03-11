import type { CodegenConfig } from "@graphql-codegen/cli";
import { loadEnvConfig } from "@next/env";
import env from "../../../env.mjs";

// Load environment variables from .env files
const projectDir = process.cwd();
loadEnvConfig(projectDir);

const config: CodegenConfig = {
  schema: `https://graphql.contentful.com/content/v1/spaces/${
    env.CONTENTFUL_SPACE_ID
  }/environments/${env.CONTENTFUL_ENVIRONMENT || "master"}?access_token=${
    env.CONTENTFUL_ACCESS_TOKEN
  }`,
  documents: ["src/lib/contentful/queries/**/*.graphql"],
  overwrite: true,
  generates: {
    "src/lib/contentful/__generated/sdk.ts": {
      plugins: [
        "typescript",
        "typescript-operations",
        "typescript-graphql-request",
      ],
      config: {
        rawRequest: false,
      },
    },
    "src/lib/contentful/__generated/graphql.schema.json": {
      plugins: ["introspection"],
    },
    "src/lib/contentful/__generated/graphql.schema.graphql": {
      plugins: ["schema-ast"],
    },
  },
  hooks: {
    afterAllFileWrite: ["biome format --write"],
  },
  ignoreNoDocuments: true,
};

export default config;
