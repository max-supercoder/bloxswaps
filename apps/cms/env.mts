import { createEnv } from "@t3-oss/env-nextjs";
import "dotenv/config";
import { z } from "zod";

export const env = createEnv({
  server: {
    CMS_DATABASE_URL: z.string().url(),

    // Identity comes from Cloudflare Access in front of the app, which verifies the person and
    // injects a signed JWT. The header name is configurable because that is the one thing that
    // differs between access proxies; the token must still be a JWT verifiable against a JWKS.
    AUTH_HEADER: z.string().default("cf-access-jwt-assertion"),
    AUTH_JWKS_URL: z.string().url().optional(),
    // `min(1)` is load-bearing on both: jose skips a check on an empty string but still demands the
    // claim, so `AUTH_AUDIENCE=""` reads as configured while verifying nothing. Fail at boot.
    AUTH_ISSUER: z.string().min(1).optional(),
    AUTH_AUDIENCE: z.string().min(1).optional(),

    // Development only — there is no proxy in front of a local dev server. Ignored outside
    // development, so a stray value in a deployed environment is not a way in.
    AUTH_DEV_EMAIL: z.string().email().optional(),
    AUTH_DEV_NAME: z.string().optional(),
  },
  client: {},
  runtimeEnv: {
    CMS_DATABASE_URL: process.env.CMS_DATABASE_URL,
    AUTH_HEADER: process.env.AUTH_HEADER,
    AUTH_JWKS_URL: process.env.AUTH_JWKS_URL,
    AUTH_ISSUER: process.env.AUTH_ISSUER,
    AUTH_AUDIENCE: process.env.AUTH_AUDIENCE,
    AUTH_DEV_EMAIL: process.env.AUTH_DEV_EMAIL,
    AUTH_DEV_NAME: process.env.AUTH_DEV_NAME,
  },
});

export default env;
