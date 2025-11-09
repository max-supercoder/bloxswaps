import { TradeStatus } from "@bloxswaps/database";
import { z } from "zod";
import { BaseMessageSchema } from "./base.js";

// Trade status management schemas
export const CheckTradeStatusSchema = BaseMessageSchema.extend({
  type: z.literal("check_trade_status"),
  tradeId: z.string(),
});

export type CheckTradeStatusMessage = z.infer<typeof CheckTradeStatusSchema>;

export const UpdateTradeStatusSchema = BaseMessageSchema.extend({
  type: z.literal("update_trade_status"),
  tradeId: z.string(),
  userId: z.string(),
  status: z.nativeEnum(TradeStatus),
  reason: z.string().optional(),
});

export type UpdateTradeStatusMessage = z.infer<typeof UpdateTradeStatusSchema>;
