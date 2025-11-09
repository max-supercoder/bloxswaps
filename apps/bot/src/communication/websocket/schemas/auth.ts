import { z } from "zod";
import { BaseMessageSchema } from "./base.js";

// Auth schemas
export const OnConnectSchema = BaseMessageSchema.extend({
  type: z.literal("on_connect"),
  id: z.string(),
  authToken: z.string(),
});

export type OnConnectMessage = z.infer<typeof OnConnectSchema>;
