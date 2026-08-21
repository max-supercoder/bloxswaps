import { createEnv } from "@t3-oss/env-nextjs";
import "dotenv/config";
import { z } from "zod";

export const env = createEnv({
  server: {
    CMS_DATABASE_URL: z.string().url(),
    // Read only by src/lib/auth/session.ts, which is the temporary bridge to BloxSwaps' JWT.
    // It goes away with Cognito.
    BLOXSWAPS_API_BASE_URI: z.string().url(),
  },
  client: {},
  runtimeEnv: {
    CMS_DATABASE_URL: process.env.CMS_DATABASE_URL,
    BLOXSWAPS_API_BASE_URI: process.env.BLOXSWAPS_API_BASE_URI,
  },
});

export default env;
