import {
  type BotTrade,
  BotTradeStatus,
  type TradeItem,
  TradeRole,
} from "@bloxswaps/database";

type LegWithItems = { items: Pick<TradeItem, "tradeRole">[] };

// The deposit leg carries the user's items; withdrawals are funded by it, so it must complete first.
export const isDepositLeg = <T extends LegWithItems>(leg: T): boolean =>
  leg.items.some((item) => item.tradeRole === TradeRole.USER);

// Legs the user may execute right now: the deposit leg while it is IN_PROGRESS, else every in-progress leg.
export const actionableLegs = <
  T extends LegWithItems & Pick<BotTrade, "status">,
>(
  botTrades: T[],
): T[] => {
  const inProgress = botTrades.filter(
    (leg) => leg.status === BotTradeStatus.IN_PROGRESS,
  );
  const deposit = inProgress.filter(isDepositLeg);
  return deposit.length > 0 ? deposit : inProgress;
};
