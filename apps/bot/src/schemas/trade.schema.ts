import { z } from 'zod';
import { TradeStatus, TradeType } from '@prisma/client';
import { BaseItemSchema, CategoryInventoryMapSchema } from './common.schema.js';

export const TradeItemSchema = BaseItemSchema.extend({  
  assetId: z.string(),
  tradeType: z.nativeEnum(TradeType)
});

export const TradeItemsSchema = z.record(
  z.nativeEnum(TradeType),
  CategoryInventoryMapSchema
);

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
  position: z.number(),
  userId: z.string(),
  userName: z.string(),
  items: TradeItemsSchema
});

export const TradeCompleteSchema = z.object({
  tradeId: z.string(),
  status: z.nativeEnum(TradeStatus)
});

export const RawTradeItemSchema = TradeItemSchema
  .extend({
    tradeId: z.string(),
    id: z.string(),
    assetId: z.string()
  })
  .required();