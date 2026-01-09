import withBundleAnalyzer from "@next/bundle-analyzer";
import withPlugins from "next-compose-plugins";
import createNextIntlPlugin from "next-intl/plugin";
import path from "node:path";
import { fileURLToPath } from "node:url";
import env from "./env.mjs";

// Explicitly point next-intl to the request config to ensure resolution in monorepos/Turbopack
const withNextIntl = createNextIntlPlugin({
  requestConfig: "./src/i18n/request.ts",
  // Generate a messages.d.ts from your base locale for rich IntelliSense
  experimental: {
    createMessagesDeclaration: ["./messages/en.json"],
  },
});
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * @type {import('next').NextConfig}
 */
const bundleAnalyzerEnabled = env.ANALYZE === "true";
const composedConfig = withPlugins(
  [withNextIntl, [withBundleAnalyzer, { enabled: bundleAnalyzerEnabled }]],
  {
    productionBrowserSourceMaps: false,
    htmlLimitedBots: /.*/,
    reactStrictMode: true,
    typedRoutes: true,
    experimental: {
      typedEnv: true,
      externalDir: true,
      authInterrupts: true,
      optimizePackageImports: ["@heroui/react", "@phosphor-icons/react"],
    },
    images: {
      qualities: [100, 70, 75],
      deviceSizes: [640, 750, 828, 1080, 1200, 1920],
      imageSizes: [16, 32, 48, 64, 96, 128, 200, 256, 384],
      minimumCacheTTL: 86400, // 24 hours
      formats: ["image/webp"],
      dangerouslyAllowSVG: false,
      contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
      remotePatterns: [
        {
          protocol: "https",
          hostname: "images.ctfassets.net",
          port: "",
          pathname: "/**",
        },
        { protocol: "https", hostname: "*.rbxcdn.com" },
      ],
    },

    pageExtensions: ["js", "jsx", "mdx", "ts", "tsx"],
    // Align Turbopack with next-intl's virtual module resolution
    // turbopack: {
    //   resolveAlias: {
    //     "@": path.resolve(__dirname, "."),
    //     "next-intl/config": "./src/i18n/request.ts",
    //   },
    //   resolveExtensions: [".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs", ".cjs"],
    //   root: path.resolve(__dirname, "../.."), // adjust root to monorepo root
    // },
    async rewrites() {
      return [
        { source: "/healthz", destination: "/api/health" },
        { source: "/api/healthz", destination: "/api/health" },
        { source: "/health", destination: "/api/health" },
        { source: "/ping", destination: "/api/health" },
        { source: "/prices", destination: "/" },
      ];
    },
    async headers() {
      const isProd = env.VERCEL_ENV
        ? env.VERCEL_ENV === "production"
        : env.NODE_ENV === "production";

      // If you prefer to only set these in prod:
      if (!isProd) return [];

      return [
        // All Next build assets
        {
          source: "/_next/static/:path*",
          headers: [{ key: "X-Robots-Tag", value: "noindex" }],
        },
        // RSC/SSG JSON payloads
        {
          source: "/_next/data/:path*",
          headers: [{ key: "X-Robots-Tag", value: "noindex" }],
        },
        // Image optimizer output
        {
          source: "/_next/image",
          headers: [{ key: "X-Robots-Tag", value: "noindex, noimageindex" }],
        },
        // (Optional) any root-level JS/CSS you serve from /public
        { source: "/:path*.js", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
        { source: "/:path*.css", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
        // (Optional) in case a sourcemap slips through
        { source: "/:path*.map", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      ];
    },
    async redirects() {
      return [
        { source: "/&", destination: "/", permanent: true },
        { source: "/$", destination: "/", permanent: true },
        { source: "/BloxSwaps", destination: "/", permanent: true },
      ];
    },
  },
);

const config = async (phase, defaults) => {
  const resolvedConfig = await composedConfig(phase, defaults);

  if (resolvedConfig && "amp" in resolvedConfig) {
    // next-compose-plugins copies Next's defaults (including amp), so strip it to avoid warnings.
    delete resolvedConfig.amp;
  }

  return resolvedConfig;
};

export default config;
