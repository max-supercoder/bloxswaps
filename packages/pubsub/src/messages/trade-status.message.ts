import { z } from "zod";

export const tradeStatusMessageSchema = z.object({
  tradeId: z.string().min(1),
});

export type TradeStatusMessage = z.infer<typeof tradeStatusMessageSchema>;
