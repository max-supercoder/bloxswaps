import { ItemQuantityService } from "@bloxswaps/nest";
import type { ScenarioContext, ScenarioResult } from "../runner";

/**
 * Benchmark `ItemQuantityService.getQuantities` at realistic catalog sizes.
 * In the new Redis-driven model this aggregates the bot inventory snapshot
 * fetched from Redis instead of running a Postgres UPDATE — the bench measures
 * the read-and-aggregate path that runs whenever the API publishes quantities.
 *
 * Seed with: --items 500 --bots 13 (or similar).
 */
export async function runRecalcScaleBench(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded } = ctx;
  const allIds = seeded.items.map((i) => i.id);
  const itemQuantity = sim.app.get(ItemQuantityService);
  const sources = seeded.items.map((i) => ({ id: i.id, stockLimit: 100 }));

  const sizes = [50, 100, 200, 400, 800].filter((n) => n <= allIds.length);
  if (allIds.length >= 400 && !sizes.includes(allIds.length)) {
    sizes.push(allIds.length);
  }

  const iterations = 10;

  console.log(`  [recalc-scale-bench] catalog size: ${allIds.length}`);
  console.log(
    `  [recalc-scale-bench] ${iterations} iterations at each size (single statement, no concurrency)`,
  );
  console.log("");
  console.log(
    `  ${"N items".padStart(8)} ${"p50".padStart(8)} ${"p95".padStart(8)} ${"p99".padStart(8)} ${"max".padStart(8)}`,
  );
  console.log(`  ${"-".repeat(46)}`);

  for (const n of sizes) {
    const subset = sources.slice(0, n);
    const durations: number[] = [];

    // warmup
    await itemQuantity.getQuantities(subset);

    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      await itemQuantity.getQuantities(subset);
      durations.push(performance.now() - start);
    }

    durations.sort((a, b) => a - b);
    const p = (q: number) =>
      durations[
        Math.min(durations.length - 1, Math.floor(durations.length * q))
      ];
    console.log(
      `  ${String(n).padStart(8)} ${p(0.5).toFixed(1).padStart(8)} ${p(0.95).toFixed(1).padStart(8)} ${p(0.99).toFixed(1).padStart(8)} ${durations[durations.length - 1].toFixed(1).padStart(8)}`,
    );
  }

  console.log("");

  return {
    name: "recalc-scale-bench",
    tradesCreated: 0,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
