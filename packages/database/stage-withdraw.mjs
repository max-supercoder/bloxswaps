// Stage a WITHDRAWAL: the bot hands items to the user. Items from argv.

import { createClient } from "redis";
import { PrismaClient } from "./generated/client/index.js";

const BOT = "11547314364";
const USERNAME = "opbloxbm";
const WANT = process.argv.slice(2).map((a) => {
  const [name, qty] = a.split(":");
  return { name, qty: Number(qty ?? 1) };
});
if (!WANT.length) {
  console.error("usage: node stage-withdraw.mjs <inGameName>:<qty> ...");
  process.exit(1);
}

const p = new PrismaClient();
const r = createClient({ url: "redis://localhost:6379" });
await r.connect();
const user = await p.user.findFirstOrThrow({
  where: { robloxUsername: USERNAME },
});

const items = [];
for (const { name, qty } of WANT) {
  const details = await p.itemDetails.findFirstOrThrow({
    where: { inGameName: name },
  });
  const price = await p.price.findFirstOrThrow({
    where: { itemDetailsId: details.id },
    orderBy: { createdAt: "desc" },
  });
  items.push({ details, price, qty });
}

const appValue = items.reduce(
  (acc, i) => acc.add(i.price.sellPrice.mul(i.qty)),
  items[0].price.sellPrice.mul(0),
);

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
          create: items.map((i) => ({
            quantity: i.qty,
            tradeRole: "APP",
            itemDetailsId: i.details.id,
            priceId: i.price.id,
          })),
        },
      },
    },
  },
  include: { botTrades: { include: { items: true } } },
});

for (const i of items)
  await r.hIncrBy(`bot:${BOT}:in_progress_app`, i.details.id, i.qty);
await r.zIncrBy("bots:load", 1, BOT);
await r.set(`user:${user.id}:trade_lock`, "1", { PX: 900000 });

console.log(
  JSON.stringify(
    {
      botTradeId: trade.botTrades[0].id,
      botGives: items.map(
        (i) => `${i.details.inGameName} [${i.details.type}] x${i.qty}`,
      ),
    },
    null,
    1,
  ),
);
await r.quit();
await p.$disconnect();
