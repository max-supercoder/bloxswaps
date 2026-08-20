import { z } from "zod";
import { BaseMessageSchema } from "./base";

// Auth schemas
export const OnConnectSchema = BaseMessageSchema.extend({
  type: z.literal("on_connect"),
  id: z.string(),
  authToken: z.string(),
  // Older bots predate this and reconnect without it, so absence is normal rather than invalid
  jobId: z.string().optional(),
});

export type OnConnectMessage = z.infer<typeof OnConnectSchema>;
