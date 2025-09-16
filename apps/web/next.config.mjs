import withBundleAnalyzer from '@next/bundle-analyzer';
import { PrismaPlugin } from '@prisma/nextjs-monorepo-workaround-plugin';
import withPlugins from 'next-compose-plugins';
import createNextIntlPlugin from 'next-intl/plugin';
import path from 'path';
import { fileURLToPath } from 'url';
import env from './env.mjs';

const withNextIntl = createNextIntlPlugin({
  // Generate a messages.d.ts from your base locale for rich IntelliSense
  experimental: {
    createMessagesDeclaration: ['./messages/en.json'],
  },
});
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * @type {import('next').NextConfig}
 */
const bundleAnalyzerEnabled = env.ANALYZE === 'true';
const config = withPlugins(
  [withNextIntl, [withBundleAnalyzer, { enabled: bundleAnalyzerEnabled }]],
  {
    productionBrowserSourceMaps: false,
    reactStrictMode: true,
    typedRoutes: true,
    experimental: {
      webpackBuildWorker: true,
      externalDir: true,
      optimizeCss: true,
      viewTransition: true,
      optimizePackageImports: ['@heroui/react'],
    },
    images: {
      deviceSizes: [640, 750, 828, 1080, 1200, 1920],
      imageSizes: [16, 32, 48, 64, 96, 128, 200, 256, 384],
      minimumCacheTTL: 86400, // 24 hours
      formats: ['image/webp'],
      dangerouslyAllowSVG: false,
      contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
      remotePatterns: [
        {
          protocol: 'https',
          hostname: 'images.ctfassets.net',
          port: '',
          pathname: '/**',
        },
        { protocol: 'https', hostname: '*.rbxcdn.com' },
      ],
    },

    pageExtensions: ['js', 'jsx', 'mdx', 'ts', 'tsx'],
    webpack(webpackConfig, { isServer }) {
      // Find and modify the SVG rule

      if (isServer) {
        webpackConfig.externals = [...webpackConfig.externals, '@prisma/client', 'prisma'];
        // Add PrismaPlugin directly here for the server build
        webpackConfig.plugins.push(new PrismaPlugin());
      }

      webpackConfig.resolve.extensions.push(
        '.mjs',
        '.js',
        '.jsx',
        '.ts',
        '.tsx',
        '.cjs',
        '.md',
        '.mdx',
        '.json'
      );
      webpackConfig.resolve.alias['@'] = path.resolve(__dirname, '.');
      webpackConfig.infrastructureLogging = {
        level: 'error',
      };
      return webpackConfig;
    },
    async rewrites() {
      return [
        { source: '/healthz', destination: '/api/health' },
        { source: '/api/healthz', destination: '/api/health' },
        { source: '/health', destination: '/api/health' },
        { source: '/ping', destination: '/api/health' },
        { source: '/prices', destination: '/values' },
      ];
    },
    async headers() {
      const isProd = process.env.VERCEL_ENV
        ? process.env.VERCEL_ENV === 'production'
        : env.NODE_ENV === 'production';

      // If you prefer to only set these in prod:
      if (!isProd) return [];

      return [
        // All Next build assets
        {
          source: '/_next/static/:path*',
          headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
        },
        // RSC/SSG JSON payloads
        {
          source: '/_next/data/:path*',
          headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
        },
        // Image optimizer output
        {
          source: '/_next/image',
          headers: [{ key: 'X-Robots-Tag', value: 'noindex, noimageindex' }],
        },
        // (Optional) any root-level JS/CSS you serve from /public
        { source: '/:path*.js', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
        { source: '/:path*.css', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
        // (Optional) in case a sourcemap slips through
        { source: '/:path*.map', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      ];
    },

    eslint: {},
  }
);

export default config;
