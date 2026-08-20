import type { Bot, ItemDetails } from "@bloxswaps/database";
import type {
  BotInventory,
  BotInventoryItem,
} from "@botops/src/types/bot-inventory";
import { getPrisma } from "./prisma";
import { getRedis } from "./redis";

/**
 * What a bot is holding. Quantities live in redis and the item's identity lives in Postgres, so this
 * asks neither the bot nor the emulator — a disabled or unreachable bot reads exactly the same.
 *
 * An id in redis with no item_details row is reported rather than dropped: it means the snapshot and
 * the catalogue disagree, which is worth seeing instead of silently rendering a shorter list.
 */
export const readBotInventory = async (
  botId: Bot["id"],
): Promise<BotInventory> => {
  const redis = await getRedis();
  const held = await redis.hGetAll(`bot:${botId}:inventory`);

  const quantities = new Map<ItemDetails["id"], BotInventoryItem["quantity"]>();
  for (const [itemDetailsId, raw] of Object.entries(held)) {
    const quantity = Number(raw);
    // A zero or unparsable field is not stock — the sync writes numbers, and 0 means it was emptied
    if (Number.isFinite(quantity) && quantity > 0)
      quantities.set(itemDetailsId, quantity);
  }
  if (quantities.size === 0) {
    return {
      botId,
      items: [],
      totalQuantity: 0,
      totalValue: 0,
      unknownItemIds: [],
    };
  }

  const ids = [...quantities.keys()];
  const prisma = getPrisma();
  const [details, prices] = await Promise.all([
    prisma.itemDetails.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        displayName: true,
        type: true,
        rarity: true,
        chroma: true,
        image: true,
      },
    }),
    // Price is a time series keyed by item — one row per item, newest first, is the current price
    prisma.price.findMany({
      where: { itemDetailsId: { in: ids } },
      distinct: ["itemDetailsId"],
      orderBy: { createdAt: "desc" },
      select: { itemDetailsId: true, marketPrice: true },
    }),
  ]);

  const priceByItem = new Map<ItemDetails["id"], number>(
    prices.map((price) => [price.itemDetailsId, price.marketPrice.toNumber()]),
  );

  const items: BotInventoryItem[] = details.map((detail) => {
    const marketPrice = priceByItem.get(detail.id) ?? null;
    return {
      itemDetailsId: detail.id,
      displayName: detail.displayName,
      type: detail.type,
      rarity: detail.rarity,
      chroma: detail.chroma,
      image: detail.image,
      quantity: quantities.get(detail.id) ?? 0,
      marketPrice,
    };
  });

  items.sort((left, right) => right.quantity - left.quantity);

  const known = new Set(details.map((detail) => detail.id));

  return {
    botId,
    items,
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    totalValue: items.reduce(
      (sum, item) => sum + (item.marketPrice ?? 0) * item.quantity,
      0,
    ),
    unknownItemIds: ids.filter((id) => !known.has(id)),
  };
};
