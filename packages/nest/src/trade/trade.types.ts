import type { Prisma } from "@bloxswaps/database";

export type TradeWithBotTrades = Prisma.TradeGetPayload<{
  include: { botTrades: { include: { items: true } } };
}>;
