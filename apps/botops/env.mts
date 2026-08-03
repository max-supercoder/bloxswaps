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
    // Cloudflare Access. Unset locally; the deployed console sits behind the tunnel.
    CF_ACCESS_TEAM_DOMAIN: z.string().optional(),
    CF_ACCESS_AUD: z.string().optional(),
    // Comma-separated operator allowlists. User has no email column, so an Access identity cannot
    // be resolved to User.roles until apps/api exposes an endpoint keyed on the operator's email.
    BOTOPS_ADMIN_EMAILS: z.string().optional(),
    BOTOPS_MODERATOR_EMAILS: z.string().optional(),
  },
  runtimeEnv: {
    REDIS_URL: process.env.REDIS_URL,
    DATABASE_URL: process.env.DATABASE_URL,
    BOT_SOCKETIO_URL: process.env.BOT_SOCKETIO_URL,
    SITE_AUTH_KEY: process.env.SITE_AUTH_KEY,
    PROXY_URL: process.env.PROXY_URL,
    PROXY_KEY: process.env.PROXY_KEY,
    CF_ACCESS_TEAM_DOMAIN: process.env.CF_ACCESS_TEAM_DOMAIN,
    CF_ACCESS_AUD: process.env.CF_ACCESS_AUD,
    BOTOPS_ADMIN_EMAILS: process.env.BOTOPS_ADMIN_EMAILS,
    BOTOPS_MODERATOR_EMAILS: process.env.BOTOPS_MODERATOR_EMAILS,
  },
});

export default env;
