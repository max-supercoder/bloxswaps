import {
  BotTradeStatus,
  PriceSource,
  PrismaClient,
  TradeRole,
  TradeStatus,
} from "../generated/client";

// Seed script for synthetic trade + price data.
// Creates Trade → BotTrade → TradeItem chains and recent Price rows
// shaped to exercise every price-prediction badge path.
//
// Targets whichever DB DATABASE_URL points to. Always dry-run first.
//
//   DATABASE_URL=$SIM_URL pnpm tsx scripts/seedTrades.ts --dry-run
//   DATABASE_URL=$SIM_URL pnpm tsx scripts/seedTrades.ts

const prisma = new PrismaClient();
const DRY_RUN = process.argv.includes("--dry-run");

const SEED_USER = {
  robloxUserId: "seed-user-0",
  robloxUsername: "seed-user-0",
  robloxDisplayName: "Seed User",
};

const SEED_BOT = {
  id: "seed-bot-0",
  name: "seed-bot-0",
};

// 5 scenarios covering every prediction path
const SCENARIOS = [
  {
    name: "volume-rising",
    expectedBadge: "RISING",
    // Buy (APP) volume exceeds sell (USER) by >25%
    buysPerDay: 10,
    sellsPerDay: 3,
    // Price trend: flat (volume drives badge)
    priceStart: 100,
    priceEnd: 100,
  },
  {
    name: "volume-dropping",
    expectedBadge: "DROPPING",
    buysPerDay: 3,
    sellsPerDay: 10,
    priceStart: 100,
    priceEnd: 100,
  },
  {
    name: "price-rising",
    expectedBadge: "RISING",
    // Balanced volume — falls to price tiebreaker
    buysPerDay: 5,
    sellsPerDay: 5,
    // Price up >10%
    priceStart: 100,
    priceEnd: 115,
  },
  {
    name: "price-dropping",
    expectedBadge: "DROPPING",
    buysPerDay: 5,
    sellsPerDay: 5,
    // Price down >10%
    priceStart: 100,
    priceEnd: 85,
  },
  {
    name: "stable",
    expectedBadge: "STABLE",
    buysPerDay: 5,
    sellsPerDay: 5,
    priceStart: 100,
    priceEnd: 100,
  },
] as const;

const DAYS = 7;
const SPREAD = 0.05;

function dayAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(12, 0, 0, 0); // noon, avoids midnight boundary issues
  return d;
}

function spreadPrice(market: number) {
  return {
    marketPrice: market,
    buyPrice: Math.max(1, Math.round(market * (1 - SPREAD) * 100) / 100),
    sellPrice: Math.max(2, Math.round(market * (1 + SPREAD) * 100) / 100),
  };
}

async function main() {
  console.log(DRY_RUN ? "=== DRY RUN ===" : "=== SEEDING ===");

  // 1. Pick items from DB
  const items = await prisma.itemDetails.findMany({
    take: SCENARIOS.length * 2,
    select: { id: true, displayName: true },
  });

  if (items.length < SCENARIOS.length) {
    console.error(
      `Need at least ${SCENARIOS.length} items in DB, found ${items.length}`,
    );
    process.exit(1);
  }

  // Assign items to scenarios (2 per scenario if enough, else 1)
  const assignments: {
    itemId: string;
    itemName: string;
    scenario: (typeof SCENARIOS)[number];
  }[] = [];
  for (let i = 0; i < SCENARIOS.length; i++) {
    assignments.push({
      itemId: items[i].id,
      itemName: items[i].displayName,
      scenario: SCENARIOS[i],
    });
    // Second item per scenario if available
    const j = i + SCENARIOS.length;
    if (j < items.length) {
      assignments.push({
        itemId: items[j].id,
        itemName: items[j].displayName,
        scenario: SCENARIOS[i],
      });
    }
  }

  console.log("\nAssignments:");
  for (const a of assignments) {
    console.log(
      `  ${a.itemName} (${a.itemId}) → ${a.scenario.name} (expect ${a.scenario.expectedBadge})`,
    );
  }

  if (DRY_RUN) {
    console.log(
      `\nWould create ${assignments.length * DAYS} trades, ${assignments.length * DAYS} price rows.`,
    );
    console.log("Re-run without --dry-run to execute.");
    await prisma.$disconnect();
    return;
  }

  // 2. Clean up prior seed data
  const existingUser = await prisma.user.findUnique({
    where: { robloxUserId: SEED_USER.robloxUserId },
    select: { id: true },
  });

  if (existingUser) {
    console.log("\nCleaning up prior seed data...");
    // Delete in FK order: TradeItem → BotTrade → Trade
    await prisma.$executeRaw`
      DELETE FROM trade_item
      WHERE bot_trade_id IN (
        SELECT bt.id FROM bot_trade bt
        JOIN trade t ON t.id = bt.trade_id
        WHERE t.user_id = ${existingUser.id}
      )
    `;
    await prisma.$executeRaw`
      DELETE FROM bot_trade
      WHERE trade_id IN (
        SELECT id FROM trade WHERE user_id = ${existingUser.id}
      )
    `;
    await prisma.trade.deleteMany({ where: { userId: existingUser.id } });
    // Clean up seed prices (tagged BLOXSWAPS, created by this script)
    // We use the seed item IDs and recent dates to scope the cleanup
    const seedItemIds = assignments.map((a) => a.itemId);
    const since = dayAgo(DAYS);
    // The stock recorder pins each snapshot to the price live at capture, so those rows must go
    // first — price_id is RESTRICT, same reason trade_item is deleted above.
    await prisma.itemStockSnapshot.deleteMany({
      where: { itemDetailsId: { in: seedItemIds } },
    });
    await prisma.price.deleteMany({
      where: {
        itemDetailsId: { in: seedItemIds },
        source: PriceSource.BLOXSWAPS,
        createdAt: { gte: since },
      },
    });
    console.log("Cleaned.");
  }

  // 3. Upsert seed user + bot
  const user = await prisma.user.upsert({
    where: { robloxUserId: SEED_USER.robloxUserId },
    update: {},
    create: SEED_USER,
  });

  await prisma.bot.upsert({
    where: { id: SEED_BOT.id },
    update: {},
    create: SEED_BOT,
  });

  // 4. Seed prices + trades per assignment
  let totalTrades = 0;
  let totalPrices = 0;

  for (const { itemId, itemName, scenario } of assignments) {
    console.log(`\nSeeding ${scenario.name} for "${itemName}"...`);

    // Seed price rows across last 7 days
    const priceIds: number[] = [];
    for (let day = DAYS - 1; day >= 0; day--) {
      const t = day / Math.max(DAYS - 1, 1);
      const market =
        scenario.priceStart +
        (scenario.priceEnd - scenario.priceStart) * (1 - t);
      const prices = spreadPrice(market);

      const price = await prisma.price.create({
        data: {
          createdAt: dayAgo(day),
          itemDetailsId: itemId,
          source: PriceSource.BLOXSWAPS,
          ...prices,
        },
      });
      priceIds.push(price.id);
      totalPrices++;
    }

    // Seed trades across last 7 days
    for (let day = DAYS - 1; day >= 0; day--) {
      const tradeDate = dayAgo(day);
      const priceId = priceIds[DAYS - 1 - day];

      const trade = await prisma.trade.create({
        data: {
          userId: user.id,
          status: TradeStatus.COMPLETED,
          createdAt: tradeDate,
          userItemsValue: 0,
          appItemsValue: 0,
          netValue: 0,
        },
      });

      const botTrade = await prisma.botTrade.create({
        data: {
          status: BotTradeStatus.COMPLETED,
          executionOrder: 1,
          tradeId: trade.id,
          botId: SEED_BOT.id,
        },
      });

      // Create buy (APP) + sell (USER) trade items
      const tradeItems = [
        ...Array.from({ length: scenario.buysPerDay }, () => ({
          quantity: 1,
          tradeRole: TradeRole.APP,
          itemDetailsId: itemId,
          priceId,
          botTradeId: botTrade.id,
          createdAt: tradeDate,
          completed: botTrade.status === BotTradeStatus.COMPLETED,
        })),
        ...Array.from({ length: scenario.sellsPerDay }, () => ({
          quantity: 1,
          tradeRole: TradeRole.USER,
          itemDetailsId: itemId,
          priceId,
          botTradeId: botTrade.id,
          createdAt: tradeDate,
          completed: botTrade.status === BotTradeStatus.COMPLETED,
        })),
      ];

      await prisma.tradeItem.createMany({ data: tradeItems });
      totalTrades++;
    }

    console.log(
      `  ${DAYS} prices, ${DAYS} trades (${scenario.buysPerDay} buys + ${scenario.sellsPerDay} sells/day)`,
    );
  }

  console.log(`\n=== Done ===`);
  console.log(`Prices created: ${totalPrices}`);
  console.log(`Trades created: ${totalTrades}`);
  console.log(`\nExpected badges:`);
  for (const a of assignments) {
    console.log(`  ${a.itemName}: ${a.scenario.expectedBadge}`);
  }

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
