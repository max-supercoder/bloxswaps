import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

export const env = createEnv({
  server: {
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
    NEXT_PUBLIC_API_BASE_URI: z.string(),
    NEXT_PUBLIC_GA_MEASUREMENT_ID: z.string().optional(),
  },
  runtimeEnv: {
    NEXT_PUBLIC_SITE_NAME: process.env.NEXT_PUBLIC_SITE_NAME,
    NEXT_PUBLIC_SITE_TITLE: process.env.NEXT_PUBLIC_SITE_TITLE,
    NEXT_PUBLIC_SITE_DESCRIPTION: process.env.NEXT_PUBLIC_SITE_DESCRIPTION,
    NEXT_PUBLIC_SITE_DOMAIN: process.env.NEXT_PUBLIC_SITE_DOMAIN,
    NEXT_PUBLIC_SITE_TWITTER: process.env.NEXT_PUBLIC_SITE_TWITTER,
    NEXT_PUBLIC_API_BASE_URI: process.env.NEXT_PUBLIC_API_BASE_URI,
    NEXT_PUBLIC_GA_MEASUREMENT_ID: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
  },
});

export default env;
