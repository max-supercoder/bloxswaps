import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

export const env = createEnv({
  server: {
    SENTRY_AUTH_TOKEN: z.string().optional(),
    SANITY_WEBHOOK_SECRET: z.string().optional(),
    SANITY_PROJECT_ID: z.string().optional(),
    SANITY_DATASET: z.string().optional(),
  },
  client: {
    NEXT_PUBLIC_SITE_NAME: z.string(),
    NEXT_PUBLIC_SITE_TITLE: z.string(),
    NEXT_PUBLIC_SITE_DESCRIPTION: z.string(),
    NEXT_PUBLIC_SITE_DOMAIN: z.string(),
    NEXT_PUBLIC_SITE_TWITTER: z.string(),
    NEXT_PUBLIC_API_URL: z.string(),
  },
  runtimeEnv: {
    SENTRY_AUTH_TOKEN: process.env.SENTRY_AUTH_TOKEN,
    SANITY_PROJECT_ID: process.env.SANITY_PROJECT_ID,
    SANITY_DATASET: process.env.SANITY_DATASET,
    SANITY_WEBHOOK_SECRET: process.env.SANITY_WEBHOOK_SECRET,
    NEXT_PUBLIC_SITE_NAME: process.env.NEXT_PUBLIC_SITE_NAME,
    NEXT_PUBLIC_SITE_TITLE: process.env.NEXT_PUBLIC_SITE_TITLE,
    NEXT_PUBLIC_SITE_DESCRIPTION: process.env.NEXT_PUBLIC_SITE_DESCRIPTION,
    NEXT_PUBLIC_SITE_DOMAIN: process.env.NEXT_PUBLIC_SITE_DOMAIN,
    NEXT_PUBLIC_SITE_TWITTER: process.env.NEXT_PUBLIC_SITE_TWITTER,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  },
});

export default env;
