import { z } from 'zod';
import { TradeStatus } from '@bloxswaps/database';


export const TradeCompleteSchema = z.object({
  tradeId: z.string(),
  giveItems: z.array(z.object({
    itemDetailsId: z.string(),
    quantity: z.number()
  })),
  status: z.nativeEnum(TradeStatus),
  userId: z.string(),
  reason: z.string().optional()
});