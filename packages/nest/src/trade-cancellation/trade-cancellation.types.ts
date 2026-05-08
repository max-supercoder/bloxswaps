import type {
  Prisma,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";

export type TradeWithBotTrades = Prisma.TradeGetPayload<{
  include: { botTrades: { include: { items: true } } };
}>;

export interface CancelTradeOptions {
  status?: TradeStatus;
  reason?: TradeCancelReason;
}
