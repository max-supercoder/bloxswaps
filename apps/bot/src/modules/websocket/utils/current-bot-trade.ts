import { BotTradeStatus } from "@bloxswaps/database";

// The bot trade a user must complete next: the lowest-executionOrder in-progress one.
// Later bot trades stay IN_PROGRESS too, so callers gate on this one, not any pending.
export const currentBotTrade = <
  T extends { status: BotTradeStatus; executionOrder: number },
>(
  botTrades: T[],
): T | undefined =>
  botTrades
    .filter((bt) => bt.status === BotTradeStatus.IN_PROGRESS)
    .sort((a, b) => a.executionOrder - b.executionOrder)[0];
