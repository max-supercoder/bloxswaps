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
const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
// Fine enough that a busy item moves several times inside every chart bucket (60min on the
// 30d view, 15min on 7d), which is what makes the line look like prod rather than a staircase
const STEP_MS = 2 * MINUTE_MS;
const STEPS_PER_DAY = DAY_MS / STEP_MS;
// Postgres chokes on a single insert of ~20k rows, so the snapshots go in batches
const INSERT_CHUNK = 5_000;
// Trades per item per day. The flow chart buckets by day, so this only decides how granular
// the underlying trade records look, not the bar heights.
const TRADES_PER_DAY = 12;

// Mirrors PRICE_SPREAD in @bloxswaps/common, which can't be imported here — that package
// depends on @bloxswaps/database, so the reverse edge would be a dependency cycle.
const SPREAD = 0.05;

// Each pattern sets the item's stockLimit rather than searching for one that fits. Local
// items are all seeded at 10, which is far coarser than production — a 10-unit item only has
// 10 distinct heights to draw, so the chart reads as a staircase. The values below are the
// three commonest limits in the prod snapshot (745 items at 30, 143 at 250, 86 at 189).

// Ceiling on in-progress quantities, as a fraction of the stock limit.
const IN_PROGRESS_SHARE = 0.1;

// How often a sample lands during a bot outage, and the most of our stock one can strand.
const OFFLINE_EPISODE_CHANCE = 0.04;
const OFFLINE_SHARE = 0.6;

// Fraction of the previous step's noise carried into the next. Low values give white noise
// that just looks like jitter; this keeps the wander slow enough to read as inventory.
const NOISE_PERSISTENCE = 0.97;

/**
 * Each pattern is a target *trajectory* for held stock, as a fill fraction over the window,
 * plus how far a random walk is allowed to pull it off that line.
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
    // Prod's commonest limit. Drains a full item over the window, stocking out at the end
    stockLimit: 30,
    volumePerDay: 900,
    fillAt: (progress: number) => 0.95 - 0.95 * progress,
    noise: 0.05,
    priceStart: 95,
    priceEnd: 138,
  },
  {
    name: "rising",
    stockLimit: 189,
    volumePerDay: 1000,
    fillAt: (progress: number) => 0.05 + 0.9 * progress,
    noise: 0.06,
    priceStart: 134,
    priceEnd: 96,
  },
  {
    name: "wandering",
    // The deep book on a popular item: no trend at all, just a slow random walk around
    // half full. Noise does all the work here, which is what an item nobody is
    // systematically draining or filling actually looks like.
    stockLimit: 250,
    volumePerDay: 1200,
    fillAt: () => 0.5,
    noise: 0.32,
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
 * A mean-reverting random walk in [-1, 1], sampled hourly and read back by interpolation.
 *
 * Each point carries most of the previous one forward and adds a shock, so the series wanders
 * instead of jittering — independent draws would average out inside a chart bucket and just
 * thicken the line. The pull toward zero stops a long walk parking at an edge and erasing the
 * trend underneath it.
 *
 * Generated per hour rather than per step so its speed is a property of the walk rather than
 * of STEP_MS: sampling it every 2 minutes instead would otherwise move stock thirty times
 * faster and swamp the volume budget.
 */
function noiseWalk(hours: number) {
  const walk: number[] = [];
  let value = 0;

  for (let i = 0; i <= hours; i++) {
    const shock = (Math.random() - 0.5) * 2 * (1 - NOISE_PERSISTENCE) * 6;
    value = Math.max(-1, Math.min(1, value * NOISE_PERSISTENCE + shock));
    walk.push(value);
  }

  return (elapsedMs: number) => {
    const at = elapsedMs / HOUR_MS;
    const i = Math.min(Math.floor(at), walk.length - 2);
    return walk[i] + (walk[i + 1] - walk[i]) * (at - i);
  };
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
  noise: number,
) {
  const desired = clamp(
    Math.round((pattern.fillAt(progress) + pattern.noise * noise) * stockLimit),
    stockLimit,
  );
  const delta = desired - held;
  const inflow = Math.max(0, delta);
  const outflow = Math.max(0, -delta);

  // volumePerDay is the *total* both sides trade, so whatever the trend already moved comes
  // out of the budget rather than being added on top of it. Without this the noise drives
  // the trajectory hard enough to multiply an item's daily volume several times over.
  const budget = pattern.volumePerDay / STEPS_PER_DAY - Math.abs(delta);
  const churn = Math.min(
    drawUnits(Math.max(0, budget) / 2),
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

/**
 * Chop a day's flow into TRADES_PER_DAY roughly equal parts, giving the remainder to the
 * earliest ones so the totals still add up exactly — the stock line is derived from these
 * same numbers, so a rounding leak would desync the two panels.
 */
function splitAcrossTrades({
  inflow,
  outflow,
}: {
  inflow: number;
  outflow: number;
}) {
  const share = (total: number, i: number) =>
    Math.floor(total / TRADES_PER_DAY) + (i < total % TRADES_PER_DAY ? 1 : 0);

  return Array.from({ length: TRADES_PER_DAY }, (_, i) => ({
    inflow: share(inflow, i),
    outflow: share(outflow, i),
  })).filter(({ inflow, outflow }) => inflow > 0 || outflow > 0);
}

async function main() {
  console.log(DRY_RUN ? "=== DRY RUN ===" : "=== SEEDING ===");
  console.log(
    `Target: ${process.env.DATABASE_URL?.replace(/\/\/[^@]*@/, "//***@")}`,
  );

  // 1. Pick one item per pattern
  const items = await prisma.itemDetails.findMany({
    orderBy: { id: "asc" }, // Stable across runs, so cleanup finds the previous run's rows
    take: PATTERNS.length,
    select: { id: true, displayName: true, stockLimit: true },
  });

  if (items.length < PATTERNS.length) {
    console.error(
      `Need at least ${PATTERNS.length} items to seed, found ${items.length}`,
    );
    process.exit(1);
  }

  const assignments = items.map((item, i) => ({ item, pattern: PATTERNS[i] }));

  console.log("\nAssignments:");
  for (const { item, pattern } of assignments) {
    console.log(
      `  ${item.displayName} (${item.id}) → ${pattern.name}, limit ${item.stockLimit} → ${pattern.stockLimit}, ~${pattern.volumePerDay}/day`,
    );
  }

  if (DRY_RUN) {
    console.log(
      `\nWould clear ALL item_stock_snapshot rows, raise the stock limits above, then create ${assignments.length * DAYS} price rows, ${assignments.length * DAYS * TRADES_PER_DAY} trades and up to ${assignments.length * DAYS * STEPS_PER_DAY} snapshots.`,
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

    // Raise the item to a production-shaped limit. Every local item ships at 10, which is
    // too coarse to draw: the snapshot column is denormalised, so this has to land before
    // the rows referencing it are written.
    const { stockLimit } = pattern;
    await prisma.itemDetails.update({
      where: { id: item.id },
      data: { stockLimit },
    });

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
    const noiseAt = noiseWalk(Math.ceil((end - start) / HOUR_MS));
    let held = clamp(Math.round(pattern.fillAt(0) * stockLimit), stockLimit);
    let lastState = "";
    let priceIndex = 0;
    const rows: Prisma.ItemStockSnapshotCreateManyInput[] = [];
    // Daily flow totals, keyed by days-ago, so each day becomes one trade
    const dailyFlow = new Map<number, { inflow: number; outflow: number }>();

    for (let at = start; at <= end; at += STEP_MS) {
      const { inflow, outflow } = stepFlow(
        pattern,
        held,
        stockLimit,
        (at - start) / Math.max(end - start, 1),
        noiseAt(at - start),
      );

      if (inflow || outflow) {
        const daysAgo = Math.floor((end - at) / DAY_MS);
        const day = dailyFlow.get(daysAgo) ?? { inflow: 0, outflow: 0 };
        day.inflow += inflow;
        day.outflow += outflow;
        dailyFlow.set(daysAgo, day);
      }

      held = clamp(held + inflow - outflow, stockLimit);

      const state = stockState(held, stockLimit);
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
        stockLimit,
        capturedAt: new Date(at),
        ...state,
      });
    }

    for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
      await prisma.itemStockSnapshot.createMany({
        data: rows.slice(i, i + INSERT_CHUNK),
      });
    }
    totalSnapshots += rows.length;

    // Each day's flow is spread across several trades rather than one bulk row, so the
    // trade records look like real activity. The volume endpoint sums quantity per day, so
    // the bars come out identical either way.
    //
    // Written with createManyAndReturn rather than a create() per trade: at this volume
    // that is thousands of round trips, and each layer needs the previous layer's ids.
    const slices = [...dailyFlow].flatMap(([daysAgo, flow]) =>
      splitAcrossTrades(flow).map((quantities, i) => ({
        // Spread backwards through the day that *ends* at this bucket, so today's trades
        // land before now. Dating them forward would push them past CURRENT_DATE, and
        // fetchTradeVolume's generate_series stops there — today's stock move would have
        // no bar underneath it, which is the one invariant this script exists to hold.
        at: new Date(
          end -
            (daysAgo + 1) * DAY_MS +
            ((i + 1) * DAY_MS) / (TRADES_PER_DAY + 1),
        ),
        priceId:
          prices[Math.max(0, prices.length - 1 - daysAgo)]?.id ?? prices[0].id,
        ...quantities,
      })),
    );

    const trades = await prisma.trade.createManyAndReturn({
      data: slices.map(({ at }) => ({
        userId: user.id,
        status: TradeStatus.COMPLETED,
        createdAt: at,
        userItemsValue: 0,
        appItemsValue: 0,
        netValue: 0,
      })),
      select: { id: true, createdAt: true },
    });

    const botTrades = await prisma.botTrade.createManyAndReturn({
      data: trades.map((trade) => ({
        status: BotTradeStatus.COMPLETED,
        executionOrder: 1,
        tradeId: trade.id,
        botId: SEED_BOT.id,
      })),
      select: { id: true, tradeId: true },
    });

    // Join on ids rather than array position: createManyAndReturn happens to echo input
    // order, but nothing guarantees it, and silently pairing a trade item with the wrong
    // trade is the kind of thing that would never surface. Slice timestamps are unique.
    const tradeIdByTime = new Map(
      trades.map((trade) => [trade.createdAt.getTime(), trade.id]),
    );
    const botTradeIdByTrade = new Map(
      botTrades.map((botTrade) => [botTrade.tradeId, botTrade.id]),
    );

    // USER role = items the user gives us (stock in); APP role = items the user receives
    // (stock out). completed=true or the volume query filters them out.
    const tradeItems = slices.flatMap((slice) => {
      const tradeId = tradeIdByTime.get(slice.at.getTime());
      const botTradeId = tradeId && botTradeIdByTrade.get(tradeId);
      if (!botTradeId) throw new Error(`No bot trade for slice at ${slice.at}`);

      return [
        { tradeRole: TradeRole.USER, quantity: slice.inflow },
        { tradeRole: TradeRole.APP, quantity: slice.outflow },
      ]
        .filter(({ quantity }) => quantity > 0)
        .map(({ tradeRole, quantity }) => ({
          quantity,
          tradeRole,
          itemDetailsId: item.id,
          priceId: slice.priceId,
          botTradeId,
          createdAt: slice.at,
          completed: true,
        }));
    });

    for (let i = 0; i < tradeItems.length; i += INSERT_CHUNK) {
      await prisma.tradeItem.createMany({
        data: tradeItems.slice(i, i + INSERT_CHUNK),
      });
    }
    totalTradeItems += tradeItems.length;

    const flowTotals = [...dailyFlow.values()].reduce(
      (sum, day) => ({
        inflow: sum.inflow + day.inflow,
        outflow: sum.outflow + day.outflow,
      }),
      { inflow: 0, outflow: 0 },
    );
    console.log(
      `  ${DAYS} prices, ${rows.length} snapshots, ${trades.length} trades ` +
        `(${flowTotals.inflow} in / ${flowTotals.outflow} out, ` +
        `~${Math.round((flowTotals.inflow + flowTotals.outflow) / DAYS)}/day), ` +
        `ended at ${held}/${stockLimit}`,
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
