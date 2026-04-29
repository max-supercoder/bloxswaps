import { TradeRole } from "@bloxswaps/database";
import { z } from "zod";

export const botAllocationItemSchema = z.object({
  tradeRole: z.nativeEnum(TradeRole),
  quantity: z.number(),
  itemDetailsId: z.string(),
});

export const botAllocationSchema = z.object({
  executionOrder: z.number(),
  items: z.array(botAllocationItemSchema),
});

export const redisAllocationResultSchema = z.discriminatedUnion("success", [
  z.object({
    success: z.literal(true),
    allocations: z.record(z.string(), botAllocationSchema),
  }),
  z.object({
    success: z.literal(false),
    error: z.string(),
  }),
]);
