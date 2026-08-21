import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  experimental: {
    typedEnv: true,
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
