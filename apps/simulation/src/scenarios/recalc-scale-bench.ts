import type { ScenarioContext, ScenarioResult } from "../runner";

/**
 * Benchmark the single-statement updateMultipleItemQuantities raw UPDATE
 * at realistic N. Prod bots hold ~400-800 items so `syncBotInventory`
 * passes arrays of that size to the recalc path. This scenario measures
 * wall time at a few sizes to confirm the query stays fast under real
 * catalog shape.
 *
 * Seed with: --items 500 --bots 13 (or similar). The real numbers come
 * from whatever catalog size you pass in via config.itemCount.
 */
export async function runRecalcScaleBench(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded } = ctx;
  const allIds = seeded.items.map((i) => i.id);

  const quantityCalculator = sim.app.get(
    (
      await import(
        "../../../bot/src/modules/inventory/quantity-calculator.service"
      )
    ).QuantityCalculatorService,
  );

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
    const subset = allIds.slice(0, n);
    const durations: number[] = [];

    // warmup
    await quantityCalculator.updateMultipleItemQuantities(subset);

    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      await quantityCalculator.updateMultipleItemQuantities(subset);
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
