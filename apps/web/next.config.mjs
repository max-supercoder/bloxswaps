import withBundleAnalyzer from '@next/bundle-analyzer';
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
  [withNextIntl, [withBundleAnalyzer, { enabled: bundleAnalyzerEnabled }]],
  {
    reactStrictMode: true,
    experimental: {
      webpackBuildWorker: true,
      externalDir: true,
      viewTransition: true,
      optimizePackageImports: ['@heroui/react'],
      turbo: {
        rules: {
          '*.svg': {
            loaders: [
              {
                loader: '@svgr/webpack',
                options: {
                  typescript: true,
                  icon: false,
                  svgoConfig: {
                    plugins: [
                      {
                        name: 'preset-default',
                        params: {
                          overrides: {
                            removeViewBox: false,
                          },
                        },
                      },
                    ],
                  },
                },
              },
            ],
            as: '*.js',
          },
        },
      },
    },

    images: {
      remotePatterns: [
        {
          protocol: 'https',
          hostname: 'images.ctfassets.net',
          port: '',
          pathname: '/**',
        },
        {
          protocol: 'https',
          hostname: '**.rbxcdn.com', // Note: wildcard support depends on Next.js version
        },
      ],
    },

    pageExtensions: ['js', 'jsx', 'mdx', 'ts', 'tsx'],

    webpack(webpackConfig, { isServer }) {
      if (isServer) {
        webpackConfig.externals = [...(webpackConfig.externals || []), '@prisma/client', 'prisma'];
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
  }
);

export default config;
