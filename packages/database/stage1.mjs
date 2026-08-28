// Stage ONE real trade against the live backend: node stage1.mjs <itemDetailsId> [qty]
//
// Mirrors what the allocator would have reserved, so settlement decrements land
// on reservations that exist instead of eating someone else's.
import { createClient } from "redis";
import { PrismaClient } from "./generated/client/index.js";

const BOT = "11547314364"; // 2namm3ako
const USERNAME = "opbloxbm";
const ITEM = process.argv[2];
const QTY = Number(process.argv[3] ?? 1);

if (!ITEM) {
  console.error("usage: node stage1.mjs <itemDetailsId> [qty]");
  process.exit(2);
}

const p = new PrismaClient();
const r = createClient({ url: "redis://localhost:6379" });
await r.connect();

const item = await p.itemDetails.findUniqueOrThrow({
  where: { id: ITEM },
  select: {
    id: true,
    inGameName: true,
    displayName: true,
    type: true,
    rarity: true,
    chroma: true,
  },
});
const user = await p.user.findFirstOrThrow({
  where: { robloxUsername: USERNAME },
});
const price = await p.price.findFirstOrThrow({
  where: { itemDetailsId: ITEM },
  orderBy: { createdAt: "desc" },
});

// The bot gives the item, so the user side is empty and the trade costs them
// its sell price against their site balance.
const appValue = price.sellPrice.mul(QTY);

const trade = await p.trade.create({
  data: {
    userId: user.id,
    status: "IN_PROGRESS",
    userItemsValue: 0,
    appItemsValue: appValue,
    netValue: appValue.neg(),
    botTrades: {
      create: {
        botId: BOT,
        executionOrder: 1,
        status: "IN_PROGRESS",
        items: {
          create: [
            {
              quantity: QTY,
              tradeRole: "APP",
              itemDetailsId: ITEM,
              priceId: price.id,
            },
          ],
        },
      },
    },
  },
  include: { botTrades: { include: { items: true } } },
});

await r.hIncrBy(`bot:${BOT}:in_progress_app`, ITEM, QTY);
await r.zIncrBy("bots:load", 1, BOT);
await r.set(`user:${user.id}:trade_lock`, "1", { PX: 900000 });

console.log(
  JSON.stringify(
    {
      staged: item.displayName,
      inGameName: item.inGameName,
      type: item.type,
      rarity: item.rarity,
      chroma: item.chroma,
      quantity: QTY,
      tradeId: trade.id,
      botTradeId: trade.botTrades[0].id,
      user: USERNAME,
      bot: BOT,
    },
    null,
    1,
  ),
);

await r.quit();
await p.$disconnect();
