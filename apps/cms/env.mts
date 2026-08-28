import { createEnv } from "@t3-oss/env-nextjs";
import "dotenv/config";
import { z } from "zod";

export const env = createEnv({
  server: {
    CMS_DATABASE_URL: z.string().url(),

    // Identity comes from the load balancer in front of the app, which authenticates the person
    // through Cognito and injects a signed assertion. The header name is configurable because that
    // is the one thing an access proxy is likely to change.
    AUTH_HEADER: z.string().default("x-amzn-oidc-data"),
    // Which load balancer to trust. Every one in a region signs with keys from the same endpoint,
    // so without this any of them could mint an assertion the app would accept. The region is read
    // from the ARN. `min(1)` is load-bearing: an empty string reads as configured while naming
    // nothing to check against.
    AUTH_ALB_ARN: z.string().min(1).optional(),
    // Cognito's logout endpoint. Absent by default: the load balancer session simply expires, so
    // without one there is nothing for a sign-out button to do and it is not rendered.
    AUTH_LOGOUT_URL: z.string().url().optional(),

    // Development only — there is no proxy in front of a local dev server. Ignored outside
    // development, so a stray value in a deployed environment is not a way in.
    AUTH_DEV_EMAIL: z.string().email().optional(),
    AUTH_DEV_NAME: z.string().optional(),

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
    AUTH_HEADER: process.env.AUTH_HEADER,
    AUTH_ALB_ARN: process.env.AUTH_ALB_ARN,
    AUTH_LOGOUT_URL: process.env.AUTH_LOGOUT_URL,
    AUTH_DEV_EMAIL: process.env.AUTH_DEV_EMAIL,
    AUTH_DEV_NAME: process.env.AUTH_DEV_NAME,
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
