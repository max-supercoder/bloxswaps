import { z } from "zod";
import { BaseMessageSchema, GameDataSchema, TradeItemSchema } from "./base";

// Trade event schemas (from Lua trade-handler.luau)
export const TradeStartedSchema = BaseMessageSchema.extend({
  type: z.literal("trade_started"),
  botId: z.string(),
  userId: z.string(),
  username: z.string(),
  gameData: GameDataSchema,
});

export type TradeStartedMessage = z.infer<typeof TradeStartedSchema>;

export const TradeUpdatedSchema = BaseMessageSchema.extend({
  type: z.literal("trade_updated"),
  botId: z.string(),
  botTradeId: z.number().optional(),
  userId: z.string(),
  userItems: z.array(TradeItemSchema),
  botItems: z.array(TradeItemSchema),
});

export type TradeUpdatedMessage = z.infer<typeof TradeUpdatedSchema>;

export const TradeAcceptRequestedSchema = BaseMessageSchema.extend({
  type: z.literal("trade_accept_requested"),
  botId: z.string(),
  botTradeId: z.number(),
  userId: z.string().optional(),
  tradeItems: z.object({
    userItems: z.array(TradeItemSchema),
    botItems: z.array(TradeItemSchema),
  }),
  // Screen-reading bots report whether the other side has accepted. Optional
  // because an executor bot has no way to see it, and absent must not be read
  // as false: that would stop every Lua bot from ever being approved.
  partnerAccepted: z.boolean().optional(),
});

export type TradeAcceptRequestedMessage = z.infer<
  typeof TradeAcceptRequestedSchema
>;

export const TradeCompletedSchema = BaseMessageSchema.extend({
  type: z.literal("trade_completed"),
  botId: z.string(),
  botTradeId: z.number().optional(),
  userId: z.string().optional(),
  receivedItems: z.array(TradeItemSchema).optional(),
  tradeItems: z
    .object({
      userItems: z.array(TradeItemSchema),
      botItems: z.array(TradeItemSchema),
    })
    .optional(),
});

export type TradeCompletedMessage = z.infer<typeof TradeCompletedSchema>;

export const TradeCancelledSchema = BaseMessageSchema.extend({
  type: z.literal("trade_cancelled"),
  botId: z.string(),
  botTradeId: z.number().optional(),
});

export type TradeCancelledMessage = z.infer<typeof TradeCancelledSchema>;

export const TradeIdTimeoutSchema = BaseMessageSchema.extend({
  type: z.literal("trade_id_timeout"),
  botId: z.string(),
  userId: z.string().optional(),
});

export type TradeIdTimeoutMessage = z.infer<typeof TradeIdTimeoutSchema>;
