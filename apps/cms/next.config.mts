import { join } from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  // Ships a self-contained server the runtime image can run without the workspace around it
  output: "standalone",
  // pnpm hoists to the repo root, so tracing from apps/cms alone misses every linked package
  outputFileTracingRoot: join(import.meta.dirname, "../.."),
  // Prisma's client is generated into ./generated rather than node_modules, so tracing does not
  // follow it. Without this the standalone server starts and then fails on its first query.
  outputFileTracingIncludes: {
    "/**/*": ["./generated/client/**/*"],
  },
  // Turbopack emits browser source maps unconditionally — an editor's source is not public
  productionBrowserSourceMaps: false,
  experimental: {
    typedEnv: true,
    // Load-bearing in this monorepo — lets the app import across package boundaries.
    externalDir: true,
    optimizePackageImports: ["@heroui/react", "@phosphor-icons/react"],
  },
  images: {
    // Same call as apps/web: bypass /_next/image and serve origin URLs directly. The CMS shows the
    // same S3 assets the public site does, at admin traffic volumes.
    unoptimized: true,
  },
};

export default config;
