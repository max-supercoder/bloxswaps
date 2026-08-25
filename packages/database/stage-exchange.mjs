// Stage an EXCHANGE: both sides hand something over in the same window.
//
// The one trade shape neither stage-deposit nor stage-withdraw produces, and the
// only one where the bot has to fill its own slots AND verify the user's in the
// same window - so it is the only one that exercises both artwork paths at once.
//
// usage: node stage-exchange.mjs gives A:1 B:2 -- takes C:1
//   "gives" are the bot's items (APP), "takes" are the user's (USER).

import { createClient } from "redis";
import { PrismaClient } from "./generated/client/index.js";

const BOT = "11547314364";
const USERNAME = "opbloxbm";

const argv = process.argv.slice(2);
const split = argv.indexOf("--");
if (split === -1) {
  console.error(
    "usage: node stage-exchange.mjs <botGives>... -- <userGives>...",
  );
  process.exit(1);
}
const parse = (list) =>
  list.map((entry) => {
    const [name, qty] = entry.split(":");
    return { name, qty: Number(qty ?? 1) };
  });
const BOT_GIVES = parse(argv.slice(0, split));
const USER_GIVES = parse(argv.slice(split + 1));
if (!BOT_GIVES.length || !USER_GIVES.length) {
  console.error("an exchange needs items on both sides");
  process.exit(1);
}

const p = new PrismaClient();
const r = createClient({ url: "redis://localhost:6379" });
await r.connect();
const user = await p.user.findFirstOrThrow({
  where: { robloxUsername: USERNAME },
});

async function priced(list) {
  const out = [];
  for (const { name, qty } of list) {
    const details = await p.itemDetails.findFirstOrThrow({
      where: { inGameName: name },
    });
    const price = await p.price.findFirstOrThrow({
      where: { itemDetailsId: details.id },
      orderBy: { createdAt: "desc" },
    });
    out.push({ details, price, qty });
  }
  return out;
}

const appItems = await priced(BOT_GIVES);
const userItems = await priced(USER_GIVES);

const zero = appItems[0].price.sellPrice.mul(0);
const appValue = appItems.reduce(
  (acc, i) => acc.add(i.price.sellPrice.mul(i.qty)),
  zero,
);
const userValue = userItems.reduce(
  (acc, i) => acc.add(i.price.buyPrice.mul(i.qty)),
  zero,
);

const trade = await p.trade.create({
  data: {
    userId: user.id,
    status: "IN_PROGRESS",
    userItemsValue: userValue,
    appItemsValue: appValue,
    netValue: userValue.sub(appValue),
    botTrades: {
      create: {
        botId: BOT,
        executionOrder: 1,
        status: "IN_PROGRESS",
        items: {
          create: [
            ...appItems.map((i) => ({
              quantity: i.qty,
              tradeRole: "APP",
              itemDetailsId: i.details.id,
              priceId: i.price.id,
            })),
            ...userItems.map((i) => ({
              quantity: i.qty,
              tradeRole: "USER",
              itemDetailsId: i.details.id,
              priceId: i.price.id,
            })),
          ],
        },
      },
    },
  },
  include: { botTrades: { include: { items: true } } },
});

// Mirror the allocator's bookkeeping so settlement decrements land on real rows.
for (const i of appItems)
  await r.hIncrBy(`bot:${BOT}:in_progress_app`, i.details.id, i.qty);
for (const i of userItems)
  await r.hIncrBy(`bot:${BOT}:in_progress_user`, i.details.id, i.qty);
await r.zIncrBy("bots:load", 1, BOT);
await r.set(`user:${user.id}:trade_lock`, "1", { PX: 900000 });

console.log(
  JSON.stringify(
    {
      tradeId: trade.id,
      botTradeId: trade.botTrades[0].id,
      botGives: appItems.map(
        (i) => `${i.details.inGameName} [${i.details.type}] x${i.qty}`,
      ),
      userGives: userItems.map(
        (i) => `${i.details.inGameName} [${i.details.type}] x${i.qty}`,
      ),
    },
    null,
    1,
  ),
);
await r.quit();
await p.$disconnect();
