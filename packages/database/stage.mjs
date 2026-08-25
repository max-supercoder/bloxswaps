import { createClient } from "redis";
import { PrismaClient } from "./generated/client/index.js";

const BOT = "11547314364"; // 2namm3ako
const USERNAME = "opbloxbm";
const ITEM = "cmqpbdxv90096fo30gjbgvznc"; // Luger, GODLY Gun
const QTY = 1;

const p = new PrismaClient();
const r = createClient({ url: "redis://localhost:6379" });
await r.connect();

const user = await p.user.findFirstOrThrow({
  where: { robloxUsername: USERNAME },
});
const price = await p.price.findFirstOrThrow({
  where: { itemDetailsId: ITEM },
  orderBy: { createdAt: "desc" },
});

// The bot gives the item, so the user's side is empty and the trade costs them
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

// Mirror what the allocator would have reserved, so settlement decrements land
// on reservations that exist instead of eating someone else's.
await r.hIncrBy(`bot:${BOT}:in_progress_app`, ITEM, QTY);
await r.zIncrBy("bots:load", 1, BOT);
await r.set(`user:${user.id}:trade_lock`, "1", { PX: 900000 });

console.log(
  JSON.stringify(
    {
      tradeId: trade.id,
      botTradeId: trade.botTrades[0].id,
      user: user.robloxUsername,
      robloxUserId: user.robloxUserId,
      gives: `Luger x${QTY}`,
      sellPrice: price.sellPrice.toString(),
    },
    null,
    1,
  ),
);
await r.quit();
await p.$disconnect();
