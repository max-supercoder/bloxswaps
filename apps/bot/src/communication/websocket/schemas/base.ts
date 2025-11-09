import { z } from "zod";

// Base message schema that all messages must have
export const BaseMessageSchema = z.object({
  type: z.string(),
  messageId: z.string().optional(),
  timestamp: z.number().optional(),
});

export type BaseMessage = z.infer<typeof BaseMessageSchema>;

// GameData schema that matches the actual Lua data format
export const GameDataSchema = z.object({
  userInventory: z.record(z.number()).optional(), // Record<string, number> from Lua
  botInventory: z.record(z.number()).optional(), // Record<string, number> from Lua
});

export type GameData = z.infer<typeof GameDataSchema>;

// TradeItem schema that matches the internal interface
export const TradeItemSchema = z.object({
  name: z.string(),
  quantity: z.number(),
  category: z.string(),
});

export type TradeItem = z.infer<typeof TradeItemSchema>;
