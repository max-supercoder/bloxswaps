import { TradeItemDto } from '@api/src/modules/trade/dto/create-trade.dto';
import type { Prisma } from '@bloxswaps/database';

export type PricedItemDetails = Prisma.ItemDetailsGetPayload<{ include: { prices: true } }>;

export type TradeMapEntry = TradeItemDto & {
  itemDetails: PricedItemDetails;
};

export type TradeMap = { giveItems: TradeMapEntry[]; receiveItems: TradeMapEntry[] };
