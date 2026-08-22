import { createEnv } from "@t3-oss/env-nextjs";
import "dotenv/config";
import { z } from "zod";

export const env = createEnv({
  server: {
    CMS_DATABASE_URL: z.string().url(),
    // Read only by src/lib/auth/session.ts, which is the temporary bridge to BloxSwaps' JWT.
    // It goes away with Cognito.
    BLOXSWAPS_API_BASE_URI: z.string().url(),
    // Optional: without both, a publish cannot purge the public site cache. Warned about at the
    // point of use rather than refused here, so the CMS still runs for local content work.
    WEB_APP_URL: z.string().url().optional(),
    REVALIDATE_SECRET: z.string().optional(),
    // Optional: without them image upload reports itself unavailable rather than the app refusing
    // to start, so content work continues on a machine with no AWS credentials.
    AWS_REGION: z.string().optional(),
    AWS_ACCESS_KEY_ID: z.string().optional(),
    AWS_SECRET_ACCESS_KEY: z.string().optional(),
    S3_BUCKET: z.string().optional(),
    S3_PUBLIC_URL: z.string().url().optional(),
  },
  client: {},
  runtimeEnv: {
    CMS_DATABASE_URL: process.env.CMS_DATABASE_URL,
    BLOXSWAPS_API_BASE_URI: process.env.BLOXSWAPS_API_BASE_URI,
    WEB_APP_URL: process.env.WEB_APP_URL,
    REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
    AWS_REGION: process.env.AWS_REGION,
    AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
    S3_BUCKET: process.env.S3_BUCKET,
    S3_PUBLIC_URL: process.env.S3_PUBLIC_URL,
  },
});

export default env;
