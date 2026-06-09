import { z } from "zod";

export const balanceUpdateMessageSchema = z.object({
  userBalance: z.string().min(1),
  userId: z.string(),
});

export type BalanceUpdateMessage = z.infer<typeof balanceUpdateMessageSchema>;
