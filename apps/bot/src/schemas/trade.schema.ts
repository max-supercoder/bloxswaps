import { z } from 'zod';
import { TradeStatus, TradeRole } from '@bloxswaps/database';
import { BaseItemSchema, CategoryInventoryMapSchema, ItemDetailsSchema } from './common.schema.js';

export const TradeItemSchema = BaseItemSchema.extend({
  assetId: z.string(),
});

export const TradeItemsSchema = z.object({
  giveItems: CategoryInventoryMapSchema,
  receiveItems: CategoryInventoryMapSchema
});

export const TradeRequestSchema = z.object({
  userDetails: z.object({
    userId: z.string(),
    userName: z.string()
  }),
  giveItems: CategoryInventoryMapSchema,
  receiveItems: CategoryInventoryMapSchema
});

export const TradeResponseSchema = z.object({
  tradeId: z.string(),
  userId: z.string(),
  items: TradeItemsSchema,
  game: z.string()
});

export const TradeCompleteSchema = z.object({
  tradeId: z.string(),
  status: z.nativeEnum(TradeStatus),
  reason: z.string().optional()
});

// Database schema representations
export const RawTradeItemSchema = z.object({
  id: z.number(),
  quantity: z.number().int().min(1),
  tradeRole: z.nativeEnum(TradeRole),
  itemDetailsId: z.string(),
  tradeId: z.number(),
  priceId: z.number()
});

export const TradeWithItemsSchema = z.object({
  id: z.number(),
  userId: z.string(),
  status: z.nativeEnum(TradeStatus),
  createdAt: z.date(),
  items: z.array(
    z.object({
      id: z.number(),
      quantity: z.number(),
      tradeRole: z.nativeEnum(TradeRole),
      itemDetailsId: z.string(),
      tradeId: z.number(),
      priceId: z.number(),
      itemDetails: ItemDetailsSchema
    })
  )
});