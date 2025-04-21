import type { Prisma } from '@bloxswaps/database';
import { TradeItemRequestDto } from '@bloxswaps/dto';

export type PricedItemDetails = Prisma.ItemDetailsGetPayload<{ include: { prices: true } }>;

export type TradeMapEntry = TradeItemRequestDto & {
  itemDetails: PricedItemDetails;
};

export type TradeMap = { giveItems: TradeMapEntry[]; receiveItems: TradeMapEntry[] };
