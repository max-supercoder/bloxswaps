import { z } from "zod";
import { BaseMessageSchema } from "./base";

// Response schemas for async operations
export const TradeResponseSchema = BaseMessageSchema.extend({
  type: z.literal("trade_response"),
  messageId: z.string(),
  success: z.boolean(),
  data: z.record(z.unknown()).optional(),
  error: z.string().optional(),
});


export const BotActionResponseSchema = BaseMessageSchema.extend({
  type: z.literal("bot_action_response"),
  messageId: z.string(),
  botId: z.string(),
  success: z.boolean(),
  data: z.record(z.unknown()).optional(),
  error: z.string().optional(),
});
