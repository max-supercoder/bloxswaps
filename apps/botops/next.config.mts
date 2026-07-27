import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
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
        ],
      },
    ];
  },
};

export default config;
