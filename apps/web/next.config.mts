import withBundleAnalyzer from "@next/bundle-analyzer";
import { PHASE_PRODUCTION_BUILD } from "next/constants.js";
import createNextIntlPlugin from "next-intl/plugin";
import { Config } from "next-recompose-plugins";

// Explicitly point next-intl to the request config to ensure resolution in monorepos/Turbopack

const config = new Config({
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
    // Bypass /_next/image — serve origin URLs directly. Cost over fidelity.
    // Re-enable by removing this line; the tuning below is preserved.
    unoptimized: true,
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
      // Blog images re-hosted off Contentful. Kept alongside ctfassets.net until the re-host is
      // verified in every environment — dropping it early would blank any not-yet-migrated image.
      {
        protocol: "https",
        hostname: "bloxswaps-blog-assets.s3.us-east-2.amazonaws.com",
        port: "",
        pathname: "/**",
      },
      // CloudFront in front of the blog bucket. Read from env so standing up a distribution needs
      // no code change. Only enforced when `unoptimized` is off — kept correct for when it is.
      ...(process.env.NEXT_PUBLIC_IMAGE_CDN_HOST
        ? [
            {
              protocol: "https" as const,
              hostname: process.env.NEXT_PUBLIC_IMAGE_CDN_HOST,
              port: "",
              pathname: "/**",
            },
          ]
        : []),
      { protocol: "https", hostname: "*.rbxcdn.com" },
      { protocol: "http", hostname: "www.roblox.com" },
      { protocol: "https", hostname: "www.roblox.com" },
    ],
  },

  pageExtensions: ["js", "jsx", "mdx", "ts", "tsx"],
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
    const isProd = process.env.VERCEL_ENV
      ? process.env.VERCEL_ENV === "production"
      : process.env.NODE_ENV === "production";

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
      {
        source: "/:path*.js",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
      {
        source: "/:path*.css",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
      // (Optional) in case a sourcemap slips through
      {
        source: "/:path*.map",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/&", destination: "/", permanent: true },
      { source: "/$", destination: "/", permanent: true },
      { source: "/BloxSwaps", destination: "/", permanent: true },
      {
        source: "/affiliate",
        destination: "/profile?tab=affiliate",
        permanent: true,
      },
      {
        source: "/:locale/affiliate",
        destination: "/:locale/profile?tab=affiliate",
        permanent: true,
      },
      { source: "/trade", destination: "/trade-mm2", permanent: true },
      {
        source: "/:locale/trade",
        destination: "/:locale/trade-mm2",
        permanent: true,
      },
      {
        source: "/trade-checker",
        destination: "/mm2-trade-checker",
        permanent: true,
      },
      {
        source: "/:locale/trade-checker",
        destination: "/:locale/mm2-trade-checker",
        permanent: true,
      },
      {
        source: "/blog/mm2-trading-servers",
        destination: "/mm2-trading-servers",
        permanent: true,
      },
      {
        source: "/es/blog/servidores-de-intercambio-mm2",
        destination: "/es/mm2-trading-servers",
        permanent: true,
      },
      {
        source: "/pt/blog/servidores-de-troca-mm2",
        destination: "/pt/mm2-trading-servers",
        permanent: true,
      },
      { source: "/values", destination: "/mm2-values", permanent: true },
      {
        source: "/:locale/values",
        destination: "/:locale/mm2-values",
        permanent: true,
      },
      {
        source: "/blog/author/:authorSlug",
        destination: "/author/:authorSlug",
        permanent: true,
      },
      {
        source: "/:locale/blog/author/:authorSlug",
        destination: "/:locale/author/:authorSlug",
        permanent: true,
      },
      { source: "/tl/:path*", destination: "/ph/:path*", permanent: true },
      { source: "/ms/:path*", destination: "/my/:path*", permanent: true },
    ];
  },
})
  .applyPlugin((phase, _args, config) => {
    return withBundleAnalyzer({ enabled: phase === PHASE_PRODUCTION_BUILD })(
      config,
    );
  }, "@next/bundle-analyzer")
  .applyPlugin((_phase, _args, config) => {
    return createNextIntlPlugin({
      requestConfig: "./src/i18n/request.ts",
      // Generate a messages.d.ts from your base locale for rich IntelliSense
      experimental: {
        createMessagesDeclaration: ["./messages/en.json"],
      },
    })(config);
  }, "next-intl/plugin")
  .build();

export default config;
