import { z } from "zod";
import { BaseMessageSchema } from "./base";

// Auth schemas
export const OnConnectSchema = BaseMessageSchema.extend({
  type: z.literal("on_connect"),
  id: z.string(),
  authToken: z.string(),
  // Older bots predate this and reconnect without it, so absence is normal rather than invalid
  jobId: z.string().optional(),
  // The build the agent process is running. Lua bots never send one, so absence is
  // "unknown version", never "stale" - treating it as stale would mark the whole Lua fleet.
  agentVersion: z.string().max(64).optional(),
});

export type OnConnectMessage = z.infer<typeof OnConnectSchema>;
