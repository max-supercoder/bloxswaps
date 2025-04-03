import { z } from 'zod';
import { TradeStatus } from '@bloxswaps/database';
import { ItemsMapSchema } from './common.schema.js';



export const TradeItemsSchema = z.object({
  giveItems: ItemsMapSchema,
  receiveItems: ItemsMapSchema
});


export const TradeCompleteSchema = z.object({
  tradeId: z.string(),
  status: z.nativeEnum(TradeStatus),
  userId: z.string()
});