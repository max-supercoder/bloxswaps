import withBundleAnalyzer from '@next/bundle-analyzer';
import withMDX from '@next/mdx';
import { PrismaPlugin } from '@prisma/nextjs-monorepo-workaround-plugin';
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
    images: {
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
      ];
    },
    eslint: {},
  }
);

export default config;
