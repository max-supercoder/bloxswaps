// Close stale trades AND release what they reserved.
//
// The staging scripts mirror the allocator's bookkeeping on the way in - a
// per-user trade_lock, per-bot in_progress reservations, a load counter - and
// cancelling the DB rows alone leaves every one of them behind. Measured live:
// a 900s trade_lock survived a cleanup and the site refused to create the next
// trade because it believed one was already running, while the bot carried five
// phantom concurrent trades in bots:load.

import { createClient } from "redis";
import { PrismaClient } from "./generated/client/index.js";

const p = new PrismaClient();
const r = createClient({ url: "redis://localhost:6379" });
await r.connect();

const open = await p.trade.findMany({
  where: { status: "IN_PROGRESS" },
  select: { id: true, userId: true, botTrades: { select: { botId: true } } },
});

for (const t of open) {
  await p.botTrade.updateMany({
    where: { tradeId: t.id },
    data: { status: "CANCELLED", cancelReason: "USER_CANCELLED" },
  });
  await p.trade.update({
    where: { id: t.id },
    data: { status: "CANCELLED", cancelReason: "USER_CANCELLED" },
  });
  await r.del(`user:${t.userId}:trade_lock`);
  for (const leg of t.botTrades) {
    await r.del(`bot:${leg.botId}:in_progress_user`);
    await r.del(`bot:${leg.botId}:in_progress_app`);
    await r.zAdd("bots:load", [{ score: 0, value: leg.botId }]);
  }
}

console.log(
  `closed ${open.length} stale trades and released their reservations`,
);
await r.quit();
await p.$disconnect();
