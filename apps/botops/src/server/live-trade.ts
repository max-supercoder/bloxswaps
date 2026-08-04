import { isDepositLeg, itemDisplayName } from "@bloxswaps/common";
import { type Bot, BotTradeStatus, Role } from "@bloxswaps/database";
import type {
  LiveTrade,
  LiveTradeItem,
  LiveTradeLeg,
} from "@botops/src/types/live-trade";
import { getPrisma } from "./prisma";

/**
 * The leg this bot is executing right now, with both sides of it and every sibling leg. Null when
 * the bot holds no IN_PROGRESS leg — that is an idle bot, not a failure.
 */
export const readLiveTrade = async (
  botId: Bot["id"],
): Promise<LiveTrade | null> => {
  const leg = await getPrisma().botTrade.findFirst({
    where: { botId, status: BotTradeStatus.IN_PROGRESS },
    orderBy: { executionOrder: "asc" },
    select: {
      id: true,
      executionOrder: true,
      items: {
        select: {
          quantity: true,
          tradeRole: true,
          itemDetailsId: true,
          itemDetails: {
            select: { displayName: true, chroma: true, image: true },
          },
          price: { select: { sellPrice: true } },
        },
      },
      trade: {
        select: {
          id: true,
          status: true,
          createdAt: true,
          userItemsValue: true,
          appItemsValue: true,
          netValue: true,
          user: {
            select: { robloxUserId: true, robloxUsername: true, roles: true },
          },
          botTrades: {
            orderBy: { executionOrder: "asc" },
            select: {
              id: true,
              botId: true,
              status: true,
              executionOrder: true,
              bot: { select: { name: true } },
              items: { select: { tradeRole: true } },
            },
          },
        },
      },
    },
  });
  if (!leg) return null;

  const { trade } = leg;
  const items: LiveTradeItem[] = leg.items.map((item) => ({
    itemDetailsId: item.itemDetailsId,
    name: itemDisplayName(item.itemDetails),
    image: item.itemDetails.image,
    quantity: item.quantity,
    tradeRole: item.tradeRole,
    unitPrice: item.price.sellPrice.toString(),
  }));

  const legs: LiveTradeLeg[] = trade.botTrades.map((sibling) => ({
    botTradeId: sibling.id,
    botId: sibling.botId,
    botName: sibling.bot.name,
    status: sibling.status,
    executionOrder: sibling.executionOrder,
    isDeposit: isDepositLeg(sibling),
    isThisBot: sibling.id === leg.id,
  }));

  return {
    tradeId: trade.id,
    botTradeId: leg.id,
    status: trade.status,
    robloxUserId: trade.user.robloxUserId,
    robloxUsername: trade.user.robloxUsername,
    isAdmin: trade.user.roles.includes(Role.ADMIN),
    createdAt: trade.createdAt.getTime(),
    executionOrder: leg.executionOrder,
    isDeposit: isDepositLeg(leg),
    userItemsValue: trade.userItemsValue.toString(),
    appItemsValue: trade.appItemsValue.toString(),
    netValue: trade.netValue.toString(),
    userItems: items.filter((item) => item.tradeRole === "USER"),
    appItems: items.filter((item) => item.tradeRole === "APP"),
    legs,
  };
};
