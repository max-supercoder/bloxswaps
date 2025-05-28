import { z } from 'zod';
import { TradeStatus } from '@bloxswaps/database';


export const TradeCompleteSchema = z.object({
  tradeId: z.string(),
  status: z.nativeEnum(TradeStatus),
  userId: z.string(),
  reason: z.string().optional()
});