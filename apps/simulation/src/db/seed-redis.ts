import type { PrismaClient } from "@bloxswaps/database";
import type { RedisService } from "@bloxswaps/nest";
import type { SeededData } from "./seed";

// Long enough that a sim run never sees `bots:live` expire mid-scenario.
const BOTS_LIVE_TTL_SECONDS = 60 * 60;

/**
 * Mirror seeded Postgres state into Redis so the production trade pipeline can
 * actually allocate. Production wires this up via the bot connecting and
 * calling `redis.syncBotInventory` + `redis.setBotsLive` — sim has no real bot
 * lifecycle, so we set the same keys manually.
 */
export async function seedRedis(
  redis: RedisService,
  prisma: PrismaClient,
  seeded: SeededData,
): Promise<void> {
  const client = redis.getClient();

  // Per-bot inventory: pull the seeded BotInventory rows and mirror them into
  // `bot:{id}:inventory` hashes.
  for (const botId of seeded.botIds) {
    const rows = await prisma.botInventory.findMany({
      where: { botId },
      select: { itemDetailsId: true, quantity: true },
    });
    const items: Record<string, number> = {};
    for (const row of rows) items[row.itemDetailsId] = row.quantity;
    await redis.syncBotInventory(botId, items);
  }

  // `bots:registered` is the universe of known bots. The Lua allocator only
  // considers bots in this set.
  if (seeded.botIds.length > 0) {
    await client.sAdd("bots:registered", seeded.botIds);
  }

  // `bots:live` is the dead-man set the allocator picks from. Refreshed every
  // few seconds in prod; sim sets a long TTL once.
  await redis.setBotsLive(seeded.botIds, BOTS_LIVE_TTL_SECONDS);

  // `bots:load` ZSET drives load-balancing. Initialise every live bot at 0.
  if (seeded.botIds.length > 0) {
    await client.zAdd(
      "bots:load",
      seeded.botIds.map((botId) => ({ score: 0, value: botId })),
    );
  }
}
