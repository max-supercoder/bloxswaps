import type { BotTrade, Trade, TradeItem, User } from "@bloxswaps/database";

// Inlined instead of imported: a value import of @bloxswaps/database constructs the Prisma client
// singleton in every consumer of this barrel — including the Next.js middleware, where the missing
// query engine kills the process on each request. `satisfies` keeps them checked against the schema.
const TRADE_ROLE_USER = "USER" satisfies TradeItem["tradeRole"];
const BOT_TRADE_IN_PROGRESS = "IN_PROGRESS" satisfies BotTrade["status"];

type LegWithItems = { items: Pick<TradeItem, "tradeRole">[] };

// Deterministic cleanup job id, so the API that schedules the job and the bot that bumps it address the same one.
export const tradeCleanupJobId = (tradeId: Trade["id"]): string =>
  `cleanup-${tradeId}`;

// Payload of a trade-cleanup job, shared by the API producer and the bot that bumps it.
export interface TradeCleanupJobData {
  tradeId: Trade["id"];
}

// The deposit leg carries the user's items; withdrawals are funded by it, so it must complete first.
export const isDepositLeg = <T extends LegWithItems>(leg: T): boolean =>
  leg.items.some((item) => item.tradeRole === TRADE_ROLE_USER);

// Cancelling the deposit only tears down the whole trade when the user can't fund the remaining
// withdrawals without it. A deposit is cancellable only while IN_PROGRESS, so no withdrawal has
// settled and none of this trade's values are applied yet: the user's live balance already excludes
// the not-yet-credited deposit, and appItemsValue is the full sell-price of the still-in-progress
// withdrawals. When it fits, the deposit alone is cancelled and the funded withdrawals continue.
export const depositCancelCascades = (
  siteBalance: User["siteBalance"],
  appItemsValue: Trade["appItemsValue"],
): boolean => siteBalance.lessThan(appItemsValue);

// Legs the user may execute right now: the deposit leg while it is IN_PROGRESS, else every in-progress leg.
export const actionableLegs = <
  T extends LegWithItems & Pick<BotTrade, "status">,
>(
  botTrades: T[],
): T[] => {
  const inProgress = botTrades.filter(
    (leg) => leg.status === BOT_TRADE_IN_PROGRESS,
  );
  const deposit = inProgress.filter(isDepositLeg);
  return deposit.length > 0 ? deposit : inProgress;
};
