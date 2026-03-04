import { z } from "zod";
import { BaseMessageSchema } from "./base";

// Bot action schema (sent from server to bot)
export const BotActionSchema = BaseMessageSchema.extend({
  type: z.literal("bot_action"),
  action: z.string(),
  data: z.record(z.unknown()).optional(),
});
