import { z } from 'zod';
import { BaseMessageSchema } from './base.js';

export const PlayerJoinedSchema = BaseMessageSchema.extend({
  type: z.literal('player_joined'),
  botId: z.string(),
  displayName: z.string(),
  username: z.string(),
  playerId: z.number(),
});

export type PlayerJoinedMessage = z.infer<typeof PlayerJoinedSchema>;

export const PlayerLeftSchema = BaseMessageSchema.extend({
  type: z.literal('player_left'),
  botId: z.string(),
  displayName: z.string(),
  username: z.string(),
  playerId: z.number(),
});

export type PlayerLeftMessage = z.infer<typeof PlayerLeftSchema>;
