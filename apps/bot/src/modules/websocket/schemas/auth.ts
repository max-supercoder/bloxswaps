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
  // Whether the agent's item-name resolver actually loaded: ready:<n>:<icons>, stale:<n>
  // when the catalogue names more items than the index can render, or degraded:<reason>.
  // It falls back to plain OCR silently and keeps trading, so this is the only way to see it.
  resolver: z.string().max(64).optional(),
});

export type OnConnectMessage = z.infer<typeof OnConnectSchema>;
