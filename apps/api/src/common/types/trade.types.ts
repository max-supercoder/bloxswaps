import type { Prisma } from '@bloxswaps/database';
import { TradeItemDto } from 'src/modules/trade/dto/create-trade.dto';

export type PricedItemDetails = Prisma.ItemDetailsGetPayload<{ include: { prices: true } }>;

export type TradeMapEntry = TradeItemDto & {
  itemDetails: PricedItemDetails;
};

export type TradeMap = { giveItems: TradeMapEntry[]; receiveItems: TradeMapEntry[] };
