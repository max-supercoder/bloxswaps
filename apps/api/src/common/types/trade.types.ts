import type { Prisma, TradeRole } from "@bloxswaps/database";
import { TradeItemRequestDto } from "@bloxswaps/dto";

export type PricedItemDetails = Prisma.ItemDetailsGetPayload<{
  include: { prices: true };
}>;

export type TradeMapEntry = TradeItemRequestDto & {
  itemDetails: PricedItemDetails;
};

export type TradeMap = {
  giveItems: TradeMapEntry[];
  receiveItems: TradeMapEntry[];
};

export type Allocation = Record<
  string,
  { appItems: { itemDetailsId: string; priceId: number; quantity: number }[] }
>;

export type ItemInput = {
  quantity: number;
  tradeRole: TradeRole;
  itemDetailsId: string;
  priceId: number;
};

export type ExpiredTrade = Prisma.TradeGetPayload<{
  include: { botTrades: { include: { items: true } } };
}>;
