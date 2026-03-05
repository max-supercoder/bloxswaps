import { z } from "zod";
import { BaseMessageSchema } from "./base";

export const DisconnectModalSchema = BaseMessageSchema.extend({
  type: z.literal("disconnect_modal"),
  reason: z.string().optional(),
  title: z.string().optional(),
  body: z.string().optional(),
});

export type DisconnectModalMessage = z.infer<typeof DisconnectModalSchema>;
