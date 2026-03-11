import type {
  Prisma,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";

const tradeInclude = {
  botTrades: {
    include: {
      items: {
        include: {
          itemDetails: true,
          price: true,
          botTrade: true,
        },
      },
    },
    orderBy: { executionOrder: "asc" as const },
  },
  affiliateTrade: true,
  user: {
    include: {
      appliedAffiliateCode: true,
    },
  },
} as const;

const botTradeInclude = {
  trade: {
    include: {
      user: true,
    },
  },
  items: {
    include: {
      itemDetails: true,
      price: true,
    },
  },
} as const;

export type TradeWithAllRelations = Prisma.TradeGetPayload<{
  include: typeof tradeInclude;
}>;

export type BotTradeWithAllRelations = Prisma.BotTradeGetPayload<{
  include: typeof botTradeInclude;
}>;

export type TradeCompleteData = {
  id: string;
  status: TradeStatus;
  cancelReason?: TradeCancelReason;
};
