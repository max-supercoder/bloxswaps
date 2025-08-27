import { z } from 'zod';
import { BaseMessageSchema } from './base.js';

// Bot action schema (sent from server to bot)
export const BotActionSchema = BaseMessageSchema.extend({
  type: z.literal('bot_action'),
  action: z.string(),
  data: z.record(z.any()).optional(),
});

export type BotActionMessage = z.infer<typeof BotActionSchema>;

 