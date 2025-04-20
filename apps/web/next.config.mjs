import withBundleAnalyzer from '@next/bundle-analyzer';
import withMDX from '@next/mdx';
// import { withSentryConfig } from '@sentry/nextjs';
import withPlugins from 'next-compose-plugins';
import createNextIntlPlugin from 'next-intl/plugin';
import path from 'path';
import { fileURLToPath } from 'url';

import { env } from './env.mjs';

const withNextIntl = createNextIntlPlugin();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * @type {import('next').NextConfig}
 */
const bundleAnalyzerEnabled = env.ANALYZE === 'true';
const config = withPlugins(
  [withNextIntl(), withMDX(), [withBundleAnalyzer, { enabled: bundleAnalyzerEnabled }]],
  {
    reactStrictMode: true,
    experimental: {
      webpackBuildWorker: true,
      externalDir: true,
      optimizeCss: true,
      viewTransition: true,
      optimizePackageImports: ['@heroui/react'],
    },
    transpilePackages: ['@bloxswaps/database', '@bloxswaps/dto'],
    images: {
      remotePatterns: [
        { protocol: 'https', hostname: 'cdn.sanity.io' },
        { protocol: 'https', hostname: '*.rbxcdn.com' },
      ],
    },

    pageExtensions: ['js', 'jsx', 'mdx', 'ts', 'tsx'],
    webpack(webpackConfig) {
      // Find and modify the SVG rule
      const fileLoaderRule = webpackConfig.module.rules.find((rule) => rule.test?.test?.('.svg'));

      if (fileLoaderRule) {
        webpackConfig.module.rules.push(
          // Use file loader for SVGs imported with ?url query
          {
            ...fileLoaderRule,
            test: /\.svg$/i,
            resourceQuery: /url/,
          },
          // Convert all other SVGs to React components
          {
            test: /\.svg$/i,
            issuer: fileLoaderRule.issuer,
            resourceQuery: { not: [/url/] },
            use: [
              {
                loader: '@svgr/webpack',
                options: { typescript: true, icon: true },
              },
            ],
          }
        );

        // Modify the file loader rule to ignore SVGs
        fileLoaderRule.exclude = /\.svg$/i;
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
      ];
    },
    eslint: {},
  }
);

export default config;

// export default withSentryConfig(withSentryConfig(config, {
//     // For all available options, see:
//     // https://github.com/getsentry/sentry-webpack-plugin#options

//     // Suppresses source map uploading logs during build
//     silent: true,
//     org: 'bloxswaps', //todo: sentry setup
//     project: 'web-boilerplate',
// }, {
//     // For all available options, see:
//     // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

//     // Upload a larger set of source maps for prettier stack traces (increases build time)
//     widenClientFileUpload: true,

//     // Transpiles SDK to be compatible with IE11 (increases bundle size)
//     transpileClientSDK: false,

//     // Routes browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers (increases server load)
//     tunnelRoute: '/monitoring',

//     // Hides source maps from generated client bundles
//     hideSourceMaps: true,

//     // Automatically tree-shake Sentry logger statements to reduce bundle size
//     disableLogger: true,

//     // Enables automatic instrumentation of Vercel Cron Monitors.
//     // See the following for more information:
//     // https://docs.sentry.io/product/crons/
//     // https://vercel.com/docs/cron-jobs
//     automaticVercelMonitors: true,
// }), {
//     // For all available options, see:
//     // https://github.com/getsentry/sentry-webpack-plugin#options

//     // Suppresses source map uploading logs during build
//     silent: true,
//     org: "bloxswaps",
//     project: "web-boilerplate",
// }, {
//     // For all available options, see:
//     // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

//     // Upload a larger set of source maps for prettier stack traces (increases build time)
//     widenClientFileUpload: true,

//     // Transpiles SDK to be compatible with IE11 (increases bundle size)
//     transpileClientSDK: true,

//     // Routes browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers (increases server load)
//     tunnelRoute: "/monitoring",

//     // Hides source maps from generated client bundles
//     hideSourceMaps: true,

//     // Automatically tree-shake Sentry logger statements to reduce bundle size
//     disableLogger: true,

//     // Enables automatic instrumentation of Vercel Cron Monitors.
//     // See the following for more information:
//     // https://docs.sentry.io/product/crons/
//     // https://vercel.com/docs/cron-jobs
//     automaticVercelMonitors: true,
// });
