import {
  BotTradeStatus,
  type ItemDetails,
  type Price,
  PriceSource,
  type Prisma,
  PrismaClient,
  TradeRole,
  TradeStatus,
} from "../generated/client";

// Seed script for synthetic item stock history.
//
// Walks three items through the last 30 days and writes the on-change
// item_stock_snapshot rows the recorder would have written, the price rows each one pins
// to, and the trades that moved the stock — so the admin pricing dashboard's three panels
// tell one coherent story instead of three unrelated ones.
//
// Stock follows a per-pattern trajectory and the trades are DERIVED from it, so net flow on
// any day equals that day's change in held stock. Every step in the stock line therefore has
// a bar underneath it accounting for the move, which is the whole point of stacking the
// panels on a shared axis.
//
// Targets whichever DB DATABASE_URL points to — sim/local only. Always dry-run first.
//
//   DATABASE_URL=$SIM_URL pnpm tsx scripts/seedStockSnapshots.ts --dry-run
//   DATABASE_URL=$SIM_URL pnpm tsx scripts/seedStockSnapshots.ts

const prisma = new PrismaClient();
const DRY_RUN = process.argv.includes("--dry-run");

const SEED_USER = {
  robloxUserId: "seed-stock-user-0",
  robloxUsername: "seed-stock-user-0",
  robloxDisplayName: "Seed Stock User",
};

const SEED_BOT = { id: "seed-stock-bot-0", name: "seed-stock-bot-0" };

const DAYS = 30;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const STEPS_PER_DAY = DAY_MS / HOUR_MS;

// Mirrors PRICE_SPREAD in @bloxswaps/common, which can't be imported here — that package
// depends on @bloxswaps/database, so the reverse edge would be a dependency cycle.
const SPREAD = 0.05;

// Stock limit range the patterns are tuned for. Trajectories are fractions of the limit, so
// they scale, but a very large limit would need more than hourly steps to move smoothly.
const MIN_STOCK_LIMIT = 10;
const MAX_STOCK_LIMIT = 60;

// Balanced two-way churn, as a fraction of the stock limit per day. Pure volume: it adds
// an equal buy and sell so it inflates the flow bars without touching the trend.
const CHURN_PER_DAY = 0.25;

// Ceiling on in-progress quantities, as a fraction of the stock limit.
const IN_PROGRESS_SHARE = 0.1;

// How often a sample lands during a bot outage, and the most of our stock one can strand.
const OFFLINE_EPISODE_CHANCE = 0.04;
const OFFLINE_SHARE = 0.6;

// Cycles the mean-reverting item completes over the window, and how far it swings from
// target as a fraction of the limit. Amplitude stays under 0.5 so it never touches an edge.
const REVERSION_CYCLES = 4;
const REVERSION_AMPLITUDE = 0.28;

/**
 * Each pattern is a target *trajectory* for held stock, as a fill fraction over the window.
 *
 * Held follows the trajectory and the trades are derived from the moves it implies, rather
 * than the reverse. An earlier version drew random buys and sells and let stock fall out of
 * them, which doesn't work at this scale: on a 10-unit item the random walk's noise over 30
 * days (±12 units) buries the ~9-unit trend entirely, so "falling" drifted nowhere. Deriving
 * flow from the trajectory keeps the invariant that matters — net flow per day still equals
 * the change in held — while making the trend actually legible.
 */
const PATTERNS = [
  {
    name: "falling",
    // Drains a full item over the window and stocks out at the end
    fillAt: (progress: number) => 0.95 - 0.95 * progress,
    priceStart: 95,
    priceEnd: 138,
  },
  {
    name: "rising",
    fillAt: (progress: number) => 0.05 + 0.9 * progress,
    priceStart: 134,
    priceEnd: 96,
  },
  {
    name: "mean-reverting",
    fillAt: (progress: number) =>
      0.5 +
      REVERSION_AMPLITUDE * Math.sin(2 * Math.PI * REVERSION_CYCLES * progress),
    priceStart: 104,
    priceEnd: 109,
  },
] as const;

type Pattern = (typeof PATTERNS)[number];

function dayAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(12, 0, 0, 0); // noon, avoids midnight boundary issues
  return d;
}

// Half the spread each side of market, matching scraper.service.ts `getPrices`. Floors
// are MIN_BUY_PRICE / MIN_SELL_PRICE, also not importable from apps/api.
function spreadPrice(market: number) {
  const modifier = SPREAD / 2;
  return {
    marketPrice: market,
    buyPrice: Math.max(1, Math.round(market * (1 - modifier) * 100) / 100),
    sellPrice: Math.max(2, Math.round(market * (1 + modifier) * 100) / 100),
  };
}

function randomInt(max: number) {
  return Math.floor(Math.random() * (max + 1));
}

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(max, value));
}

/**
 * Whole units for one step from a fractional per-step rate. The fractional remainder
 * becomes a coin flip, which keeps the long-run average honest while still producing
 * whole trades and genuinely quiet hours — the flat stretches are what make the chart
 * read as a step function rather than noise.
 */
function drawUnits(perStep: number) {
  const whole = Math.floor(perStep);
  return whole + (Math.random() < perStep - whole ? 1 : 0);
}

/**
 * The trades for one step: whatever move the trajectory asks for, plus balanced churn.
 *
 * The trend move goes on one side only, so net flow always equals the change in held. The
 * churn is added to both sides, so it lifts the bars without disturbing the trend — and is
 * capped by what's physically on hand, since we can't sell stock we don't have or take in
 * more than the limit leaves room for.
 */
function stepFlow(
  pattern: Pattern,
  held: number,
  stockLimit: number,
  progress: number,
) {
  const desired = clamp(
    Math.round(pattern.fillAt(progress) * stockLimit),
    stockLimit,
  );
  const delta = desired - held;
  const inflow = Math.max(0, delta);
  const outflow = Math.max(0, -delta);

  const churn = Math.min(
    drawUnits((CHURN_PER_DAY * stockLimit) / STEPS_PER_DAY),
    held - outflow + inflow,
    stockLimit - (held + inflow - outflow),
  );

  return {
    inflow: inflow + Math.max(0, churn),
    outflow: outflow + Math.max(0, churn),
  };
}

/**
 * Derive the recorded columns from held stock exactly as ItemQuantityService does, so a
 * seeded row can't describe a state the real recorder could never produce.
 */
function stockState(held: number, stockLimit: ItemDetails["stockLimit"]) {
  // Scaled to the limit: a flat 0-2 is a fifth of a 10-unit item, enough to zero out
  // availability on its own and report a stockout for an item sitting comfortably mid-band.
  const maxInProgress = Math.max(1, Math.round(stockLimit * IN_PROGRESS_SHARE));
  const inProgressAppQuantity = Math.min(held, randomInt(maxInProgress));
  const inProgressUserQuantity = Math.min(
    stockLimit - held,
    randomInt(maxInProgress),
  );

  // Occasionally strand part of the stock on a bot that has gone offline, so the data
  // exercises the case the online split exists to expose: nothing sellable despite
  // holding plenty, because the bots holding it are down.
  const stranded =
    Math.random() < OFFLINE_EPISODE_CHANCE
      ? Math.min(held, 1 + randomInt(Math.round(held * OFFLINE_SHARE)))
      : 0;
  const inventoryQuantityOnline = held - stranded;

  return {
    inventoryQuantity: held,
    inventoryQuantityOnline,
    inProgressAppQuantity,
    inProgressUserQuantity,
    // Live bots only, per the column's definition — stock on an offline bot is held
    // but not sellable
    appAvailableQuantity: clamp(
      inventoryQuantityOnline - inProgressAppQuantity,
      stockLimit,
    ),
    // Headroom is about everything we hold, online or not
    userAvailableQuantity: clamp(
      stockLimit - held - inProgressUserQuantity,
      stockLimit,
    ),
  };
}

function packState(state: ReturnType<typeof stockState>) {
  return Object.values(state).join("|");
}

async function main() {
  console.log(DRY_RUN ? "=== DRY RUN ===" : "=== SEEDING ===");
  console.log(
    `Target: ${process.env.DATABASE_URL?.replace(/\/\/[^@]*@/, "//***@")}`,
  );

  // 1. Pick one item per pattern
  const items = await prisma.itemDetails.findMany({
    where: { stockLimit: { gte: MIN_STOCK_LIMIT, lte: MAX_STOCK_LIMIT } },
    orderBy: { id: "asc" }, // Stable across runs, so cleanup finds the previous run's rows
    take: PATTERNS.length,
    select: { id: true, displayName: true, stockLimit: true },
  });

  if (items.length < PATTERNS.length) {
    console.error(
      `Need at least ${PATTERNS.length} items with a stockLimit of ${MIN_STOCK_LIMIT}-${MAX_STOCK_LIMIT}, found ${items.length}`,
    );
    process.exit(1);
  }

  const assignments = items.map((item, i) => ({ item, pattern: PATTERNS[i] }));

  console.log("\nAssignments:");
  for (const { item, pattern } of assignments) {
    console.log(
      `  ${item.displayName} (${item.id}, limit ${item.stockLimit}) → ${pattern.name}`,
    );
  }

  if (DRY_RUN) {
    console.log(
      `\nWould clear ALL item_stock_snapshot rows, then create ${assignments.length * DAYS} price rows, ${assignments.length * DAYS} trades and up to ${assignments.length * DAYS * STEPS_PER_DAY} snapshots.`,
    );
    console.log("Re-run without --dry-run to execute.");
    await prisma.$disconnect();
    return;
  }

  // 2. Clear every snapshot, then this script's own trades and prices.
  // Snapshots go first because price_id is RESTRICT; trade_item is deleted for the same
  // reason, in FK order (trade_item → bot_trade → trade), mirroring seedTrades.ts.
  console.log("\nClearing stock snapshots and prior seed data...");
  const { count: clearedSnapshots } = await prisma.itemStockSnapshot.deleteMany(
    {},
  );

  const existingUser = await prisma.user.findUnique({
    where: { robloxUserId: SEED_USER.robloxUserId },
    select: { id: true },
  });

  if (existingUser) {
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
      WHERE trade_id IN (SELECT id FROM trade WHERE user_id = ${existingUser.id})
    `;
    await prisma.trade.deleteMany({ where: { userId: existingUser.id } });
  }

  const itemIds = assignments.map(({ item }) => item.id);
  // Skip prices another script's trades still reference — RESTRICT would reject them anyway
  const { count: deletedPrices } = await prisma.price.deleteMany({
    where: {
      itemDetailsId: { in: itemIds },
      source: PriceSource.BLOXSWAPS,
      createdAt: { gte: dayAgo(DAYS) },
      tradeItems: { none: {} },
    },
  });
  console.log(
    `Cleared ${clearedSnapshots} snapshots, ${deletedPrices} prices, and any prior seed trades.`,
  );

  // 3. Seed user + bot to hang the trades off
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

  // 4. Walk each item: prices, then the trade-driven stock path
  let totalSnapshots = 0;
  let totalPrices = 0;
  let totalTradeItems = 0;

  for (const { item, pattern } of assignments) {
    console.log(`\nSeeding ${pattern.name} for "${item.displayName}"...`);

    const prices: Pick<Price, "id" | "createdAt">[] = [];
    for (let day = DAYS - 1; day >= 0; day--) {
      const progress = (DAYS - 1 - day) / Math.max(DAYS - 1, 1);
      const market =
        pattern.priceStart + (pattern.priceEnd - pattern.priceStart) * progress;

      const price = await prisma.price.create({
        data: {
          createdAt: dayAgo(day),
          itemDetailsId: item.id,
          source: PriceSource.BLOXSWAPS,
          ...spreadPrice(Math.round(market * 100) / 100),
        },
        select: { id: true, createdAt: true },
      });
      prices.push(price);
      totalPrices++;
    }

    // Start at the first price so every snapshot has one live at its capturedAt
    const start = prices[0].createdAt.getTime();
    const end = Date.now();
    let held = clamp(
      Math.round(pattern.fillAt(0) * item.stockLimit),
      item.stockLimit,
    );
    let lastState = "";
    let priceIndex = 0;
    const rows: Prisma.ItemStockSnapshotCreateManyInput[] = [];
    // Daily flow totals, keyed by days-ago, so each day becomes one trade
    const dailyFlow = new Map<number, { inflow: number; outflow: number }>();

    for (let at = start; at <= end; at += HOUR_MS) {
      const { inflow, outflow } = stepFlow(
        pattern,
        held,
        item.stockLimit,
        (at - start) / Math.max(end - start, 1),
      );

      if (inflow || outflow) {
        const daysAgo = Math.floor((end - at) / DAY_MS);
        const day = dailyFlow.get(daysAgo) ?? { inflow: 0, outflow: 0 };
        day.inflow += inflow;
        day.outflow += outflow;
        dailyFlow.set(daysAgo, day);
      }

      held = clamp(held + inflow - outflow, item.stockLimit);

      const state = stockState(held, item.stockLimit);
      const packed = packState(state);
      if (packed === lastState) continue; // The recorder only writes on change
      lastState = packed;

      while (
        priceIndex + 1 < prices.length &&
        prices[priceIndex + 1].createdAt.getTime() <= at
      ) {
        priceIndex++;
      }

      rows.push({
        itemDetailsId: item.id,
        priceId: prices[priceIndex].id,
        stockLimit: item.stockLimit,
        capturedAt: new Date(at),
        ...state,
      });
    }

    await prisma.itemStockSnapshot.createMany({ data: rows });
    totalSnapshots += rows.length;

    // One trade per day carrying that day's net flow, split by role. The volume endpoint
    // sums quantity per day, so this renders identically to hundreds of single-unit rows.
    for (const [daysAgo, { inflow, outflow }] of dailyFlow) {
      const tradeDate = new Date(end - daysAgo * DAY_MS);
      const priceId =
        prices[Math.max(0, prices.length - 1 - daysAgo)]?.id ?? prices[0].id;

      const trade = await prisma.trade.create({
        data: {
          userId: user.id,
          status: TradeStatus.COMPLETED,
          createdAt: tradeDate,
          userItemsValue: 0,
          appItemsValue: 0,
          netValue: 0,
        },
        select: { id: true },
      });
      const botTrade = await prisma.botTrade.create({
        data: {
          status: BotTradeStatus.COMPLETED,
          executionOrder: 1,
          tradeId: trade.id,
          botId: SEED_BOT.id,
        },
        select: { id: true },
      });

      // USER role = items the user gives us (stock in); APP role = items the user
      // receives (stock out). completed=true or the volume query filters them out.
      const tradeItems = [
        { role: TradeRole.USER, quantity: inflow },
        { role: TradeRole.APP, quantity: outflow },
      ]
        .filter(({ quantity }) => quantity > 0)
        .map(({ role, quantity }) => ({
          quantity,
          tradeRole: role,
          itemDetailsId: item.id,
          priceId,
          botTradeId: botTrade.id,
          createdAt: tradeDate,
          completed: true,
        }));

      await prisma.tradeItem.createMany({ data: tradeItems });
      totalTradeItems += tradeItems.length;
    }

    const flowTotals = [...dailyFlow.values()].reduce(
      (sum, day) => ({
        inflow: sum.inflow + day.inflow,
        outflow: sum.outflow + day.outflow,
      }),
      { inflow: 0, outflow: 0 },
    );
    console.log(
      `  ${DAYS} prices, ${rows.length} snapshots, ${dailyFlow.size} trades (${flowTotals.inflow} in / ${flowTotals.outflow} out), ended at ${held}/${item.stockLimit}`,
    );
  }

  console.log(`\n=== Done ===`);
  console.log(`Prices created: ${totalPrices}`);
  console.log(`Snapshots created: ${totalSnapshots}`);
  console.log(`Trade items created: ${totalTradeItems}`);

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
