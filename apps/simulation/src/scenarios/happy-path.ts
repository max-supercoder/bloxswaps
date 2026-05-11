import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildHappyPathSequence } from "../trade/event-sequence";

/**
 * Happy path at scale: trades processed sequentially per bot.
 * In production, each bot handles one trade at a time.
 * This proves the harness works and establishes baseline metrics.
 */
export async function runHappyPathAtScale(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, config, seeded } = ctx;
  const tradeCount = Math.min(config.tradeCount, 100);
  let created = 0;

  console.log(
    `  [happy-path] Creating and processing ${tradeCount} trades sequentially`,
  );

  for (let i = 0; i < tradeCount; i++) {
    try {
      const trade = await createSimulatedTrade(
        sim.apiTradeService,
        sim.prisma as any,
        seeded,
      );
      created++;
      const steps = buildHappyPathSequence(trade, config.stepDelayMs);
      await replaySequence(sim, steps);
    } catch (err) {
      // Trade creation can fail if inventory is depleted
      if (config.verbose) {
        console.log(`  [happy-path] Trade ${i} failed: ${err}`);
      }
    }

    if (config.verbose && i > 0 && i % 25 === 0) {
      console.log(`  [happy-path] Progress: ${i}/${tradeCount}`);
    }
  }

  // Wait for any pending timeouts to clear
  await sleep(500);

  return {
    name: "happy-path",
    tradesCreated: created,
    tradesCompleted: 0, // Runner counts from DB
    tradesCancelled: 0,
  };
}
