import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    // The live read model every screen reads through.
    REDIS_URL: z.string().url().optional(),
    // The roster — which bots exist, their host, and how many cookies each has on file.
    DATABASE_URL: z.string().url().optional(),
    BOT_SOCKETIO_URL: z.string().url().optional(),
    // Admin key the bot gateway checks before it accepts an operator command.
    SITE_AUTH_KEY: z.string().optional(),
    // Cookie checks go through our proxy — never straight at roblox.com from a datacenter IP
    PROXY_URL: z.string().url().optional(),
    PROXY_KEY: z.string().optional(),
    // Where the ALB publishes its signing keys. Unset locally; the deployed console sits behind one.
    AWS_REGION: z.string().default("us-east-2"),
    // The one load balancer whose signature is trusted — see access.ts for why this is not optional
    BOTOPS_ALB_ARN: z.string().optional(),
    // Identity Center holds operator group membership; it cannot send it in the SAML assertion
    IDENTITY_STORE_ID: z.string().optional(),
    IDENTITY_CENTER_REGION: z.string().default("eu-west-2"),
    // VAPID keypair from `npx web-push generate-vapid-keys`. Optional on purpose: with neither half
    // set the console still runs, no sweep starts, and the toggle says push is not configured.
    WEB_PUSH_PUBLIC_KEY: z.string().optional(),
    WEB_PUSH_PRIVATE_KEY: z.string().optional(),
    // Who a push service contacts about us — VAPID requires a mailto: or https: URL, not a name
    WEB_PUSH_SUBJECT: z.string().optional(),
    // NegTVN solves a bot's game-join captcha from its cookie, and charges for it. Optional on
    // purpose: with no key the console still runs and the solve action says it is unconfigured.
    NEGTVN_KEY: z.string().optional(),
    // Only ever set to point a deployment at something other than NEGTVN_DEFAULT_BASE_URL
    NEGTVN_BASE_URL: z.string().url().optional(),
  },
  runtimeEnv: {
    REDIS_URL: process.env.REDIS_URL,
    DATABASE_URL: process.env.DATABASE_URL,
    BOT_SOCKETIO_URL: process.env.BOT_SOCKETIO_URL,
    SITE_AUTH_KEY: process.env.SITE_AUTH_KEY,
    PROXY_URL: process.env.PROXY_URL,
    PROXY_KEY: process.env.PROXY_KEY,
    AWS_REGION: process.env.AWS_REGION,
    BOTOPS_ALB_ARN: process.env.BOTOPS_ALB_ARN,
    IDENTITY_STORE_ID: process.env.IDENTITY_STORE_ID,
    IDENTITY_CENTER_REGION: process.env.IDENTITY_CENTER_REGION,
    WEB_PUSH_PUBLIC_KEY: process.env.WEB_PUSH_PUBLIC_KEY,
    WEB_PUSH_PRIVATE_KEY: process.env.WEB_PUSH_PRIVATE_KEY,
    WEB_PUSH_SUBJECT: process.env.WEB_PUSH_SUBJECT,
    NEGTVN_KEY: process.env.NEGTVN_KEY,
    NEGTVN_BASE_URL: process.env.NEGTVN_BASE_URL,
  },
});

export default env;
