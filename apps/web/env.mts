import { createEnv } from "@t3-oss/env-nextjs";
import "dotenv/config";
import { z } from "zod";

export const env = createEnv({
  server: {
    // Where the public site reads published content from. Server-only: every /content read is a
    // Server Component fetch, so this never needs to reach the browser. Separate from
    // NEXT_PUBLIC_API_BASE_URI because the CMS is moving to its own app — when it does, this is
    // the only value that changes.
    CONTENT_API_BASE_URI: z.string().url(),
    // Shared with the API, which calls /api/revalidate/content when published content changes.
    REVALIDATE_SECRET: z.string(),
    ROBLOX_PROXY_URL: z.string(),
    ROBLOX_PROXY_KEY: z.string(),
  },
  client: {
    NEXT_PUBLIC_SITE_NAME: z.string(),
    NEXT_PUBLIC_SITE_TITLE: z.string(),
    NEXT_PUBLIC_SITE_DESCRIPTION: z.string(),
    NEXT_PUBLIC_SITE_DOMAIN: z.string().url(),
    NEXT_PUBLIC_SITE_X: z.string().url(),
    NEXT_PUBLIC_SITE_YOUTUBE: z.string().url(),
    NEXT_PUBLIC_SITE_INSTAGRAM: z.string().url(),
    NEXT_PUBLIC_SITE_DISCORD: z.string().url(),
    NEXT_PUBLIC_SITE_TIKTOK: z.string().url(),
    NEXT_PUBLIC_API_BASE_URI: z.string().url(),
    NEXT_PUBLIC_GA_MEASUREMENT_ID: z.string().optional(),
    NEXT_PUBLIC_CLARITY_PROJECT_ID: z.string().optional(),
    NEXT_PUBLIC_AHREFS_ANALYTICS_KEY: z.string().optional(),
    NEXT_PUBLIC_CRISP_WEBSITE_ID: z.string().optional(),
    NEXT_PUBLIC_TUTORIAL_YOUTUBE_VIDEO_ID: z.string(),
  },
  runtimeEnv: {
    NEXT_PUBLIC_SITE_NAME: process.env.NEXT_PUBLIC_SITE_NAME,
    NEXT_PUBLIC_SITE_TITLE: process.env.NEXT_PUBLIC_SITE_TITLE,
    NEXT_PUBLIC_SITE_DESCRIPTION: process.env.NEXT_PUBLIC_SITE_DESCRIPTION,
    NEXT_PUBLIC_SITE_DOMAIN: process.env.NEXT_PUBLIC_SITE_DOMAIN,
    NEXT_PUBLIC_SITE_X: process.env.NEXT_PUBLIC_SITE_X,
    NEXT_PUBLIC_SITE_YOUTUBE: process.env.NEXT_PUBLIC_SITE_YOUTUBE,
    NEXT_PUBLIC_SITE_INSTAGRAM: process.env.NEXT_PUBLIC_SITE_INSTAGRAM,
    NEXT_PUBLIC_SITE_DISCORD: process.env.NEXT_PUBLIC_SITE_DISCORD,
    NEXT_PUBLIC_SITE_TIKTOK: process.env.NEXT_PUBLIC_SITE_TIKTOK,
    NEXT_PUBLIC_API_BASE_URI: process.env.NEXT_PUBLIC_API_BASE_URI,
    NEXT_PUBLIC_GA_MEASUREMENT_ID: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
    // Falls back to the API while content is still served from apps/api, so nothing needs a new
    // env var until the CMS actually moves.
    CONTENT_API_BASE_URI:
      process.env.CONTENT_API_BASE_URI ?? process.env.NEXT_PUBLIC_API_BASE_URI,
    REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
    ROBLOX_PROXY_URL: process.env.ROBLOX_PROXY_URL,
    ROBLOX_PROXY_KEY: process.env.ROBLOX_PROXY_KEY,
    NEXT_PUBLIC_CLARITY_PROJECT_ID: process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID,
    NEXT_PUBLIC_AHREFS_ANALYTICS_KEY:
      process.env.NEXT_PUBLIC_AHREFS_ANALYTICS_KEY,
    NEXT_PUBLIC_CRISP_WEBSITE_ID: process.env.NEXT_PUBLIC_CRISP_WEBSITE_ID,
    NEXT_PUBLIC_TUTORIAL_YOUTUBE_VIDEO_ID:
      process.env.NEXT_PUBLIC_TUTORIAL_YOUTUBE_VIDEO_ID,
  },
});

export default env;
