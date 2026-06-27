import { z } from "zod";

export const balanceUpdateMessageSchema = z.object({
  userId: z.string(),
  // Decimal serialised as a string — JSON can't carry a Decimal instance.
  siteBalance: z.string().min(1),
});

export type BalanceUpdateMessage = z.infer<typeof balanceUpdateMessageSchema>;
