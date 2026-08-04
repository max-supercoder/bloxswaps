import { join } from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  // Ships a self-contained server the runtime image can run without the workspace around it
  output: "standalone",
  // pnpm hoists to the repo root, so tracing from apps/botops alone misses every linked package
  outputFileTracingRoot: join(import.meta.dirname, "../.."),
  // Turbopack emits browser source maps unconditionally — this console's source is not public
  productionBrowserSourceMaps: false,
  // Prisma's generated client loads its query engine off disk, so bundling it breaks the roster
  // read. Next externalises @prisma/client by default but not our wrapper around a custom output.
  serverExternalPackages: ["@bloxswaps/database"],
  experimental: {
    typedEnv: true,
    // Load-bearing in this monorepo — lets the app import across package boundaries.
    externalDir: true,
    optimizePackageImports: ["@heroui/react", "@phosphor-icons/react"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          // Every control here is destructive, so the console is never a frame worth embedding
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default config;
