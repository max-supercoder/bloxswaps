import type { SimulationContext } from "./bootstrap";
import type { SimConfig } from "./config";
import type { SeededData } from "./db/seed";
import { seedData } from "./db/seed";
import { seedRedis } from "./db/seed-redis";
import { truncateAll } from "./db/truncate";
import { MetricsCollector } from "./metrics/collector";
import { instrumentHandlers, instrumentPrisma } from "./metrics/instruments";
import { printMetricsReport, printValidationResults } from "./metrics/reporter";
import {
  type BotActionInterceptor,
  installBotActionInterceptor,
} from "./mocks/bot-action-interceptor";
import { createMockWs } from "./mocks/ws-factory";
import { runApiRestartRecovery } from "./scenarios/api-restart-recovery";
import { runCancelThenComplete } from "./scenarios/cancel-then-complete";
import { runCancelWasCompletion } from "./scenarios/cancel-was-completion";
import { runConcurrentSettlement } from "./scenarios/concurrent-settlement";
import { runDoubleSettlement } from "./scenarios/double-settlement";
import { runDroppedTerminal } from "./scenarios/dropped-terminal";
import { runDuplicateCompletion } from "./scenarios/duplicate-completion";
// Import scenario runners
import { runHappyPathAtScale } from "./scenarios/happy-path";
import { runHotItemContention } from "./scenarios/hot-item-contention";
import { runInventoryOutOfSync } from "./scenarios/inventory-out-of-sync";
import { runOutOfOrderMultiBot } from "./scenarios/out-of-order-multibot";
import { runPlayerLeftRace } from "./scenarios/player-left-race";
import { runRecalcScaleBench } from "./scenarios/recalc-scale-bench";
import { runSlowInventory } from "./scenarios/slow-inventory";
import { runZipfianLoad } from "./scenarios/zipfian-load";
import {
  createSimulatedTrade,
  type SimulatedTrade,
} from "./trade/create-trade";
import {
  buildCancellationSequence,
  buildHappyPathSequence,
  buildPartialSequence,
  type EventStep,
} from "./trade/event-sequence";
import { validateDbState } from "./validation/db-invariants";

export interface ScenarioContext {
  sim: SimulationContext;
  config: SimConfig;
  seeded: SeededData;
  metrics: MetricsCollector;
  interceptor: BotActionInterceptor;
}

export interface ScenarioResult {
  name: string;
  tradesCreated: number;
  tradesCompleted: number;
  tradesCancelled: number;
}

const SCENARIOS: Record<
  string,
  (ctx: ScenarioContext) => Promise<ScenarioResult>
> = {
  "happy-path": runHappyPathAtScale,
  "slow-inventory": runSlowInventory,
  "api-restart-recovery": runApiRestartRecovery,
  "player-left-race": runPlayerLeftRace,
  "dropped-terminal": runDroppedTerminal,
  "duplicate-completion": runDuplicateCompletion,
  "out-of-order-multibot": runOutOfOrderMultiBot,
  "cancel-was-completion": runCancelWasCompletion,
  "double-settlement": runDoubleSettlement,
  "inventory-out-of-sync": runInventoryOutOfSync,
  "hot-item-contention": runHotItemContention,
  "concurrent-settlement": runConcurrentSettlement,
  "zipfian-load": runZipfianLoad,
  "cancel-then-complete": runCancelThenComplete,
  "recalc-scale-bench": runRecalcScaleBench,
};

export function getScenarioNames(): string[] {
  return Object.keys(SCENARIOS);
}

/**
 * Replay an event sequence through the EventManagerService.
 */
export async function replaySequence(
  sim: SimulationContext,
  steps: EventStep[],
): Promise<void> {
  for (const step of steps) {
    if (step.delayMs > 0) await sleep(step.delayMs);
    try {
      await sim.eventManager.handleEvent(
        step.eventType as any,
        step.message as any,
        createMockWs(step.botId),
      );
    } catch {
      // Handlers may throw (e.g., guards failing). The per-bot queue
      // swallows these, but direct handleEvent calls surface them.
      // We continue — the metrics wrapper already recorded the error.
    }
  }
}

/**
 * Run a single scenario with full setup/teardown.
 */
export async function runScenario(
  name: string,
  sim: SimulationContext,
  config: SimConfig,
): Promise<void> {
  const scenarioFn = SCENARIOS[name];
  if (!scenarioFn) {
    console.error(`Unknown scenario: ${name}`);
    console.log(`Available: ${Object.keys(SCENARIOS).join(", ")}`);
    return;
  }

  console.log(`\n>>> Running scenario: ${name}`);

  // Fresh state for each scenario — wipe sim Redis DB (DB 15) alongside
  // truncating Postgres so leftover bot:* / bots:live / bots:load keys from a
  // previous scenario don't leak into the next one.
  await sim.redis.getClient().flushDb();
  await truncateAll(sim.prisma as any);
  const seeded = await seedData(sim.prisma as any, config);
  // Mirror the seeded inventory into Redis so the api allocator (Lua) can pick
  // bots and the bot-side handlers settle against real reservations.
  await seedRedis(sim.redis, sim.prisma as any, seeded);

  // Refresh the item details cache after seeding
  await sim.itemDetailsCache.refresh();

  const metrics = new MetricsCollector();
  instrumentPrisma(sim.prisma as any, metrics);
  const restoreHandlers = instrumentHandlers(sim.eventManager, metrics);
  const interceptor = installBotActionInterceptor(sim.gameSessionManager);

  // Initialize bot states in GameSessionManager
  for (const botId of seeded.botIds) {
    sim.gameSessionManager.createBotState(botId);
  }

  const ctx: ScenarioContext = { sim, config, seeded, metrics, interceptor };

  try {
    const result = await scenarioFn(ctx);

    // Count actual DB state
    const completedCount = await (sim.prisma as any).trade.count({
      where: { status: "COMPLETED" },
    });
    const cancelledCount = await (sim.prisma as any).trade.count({
      where: { status: { in: ["CANCELLED", "PARTIALLY_COMPLETED"] } },
    });

    printMetricsReport(
      name,
      metrics,
      result.tradesCreated,
      completedCount,
      cancelledCount,
    );

    const validationResults = await validateDbState(sim.prisma as any);
    printValidationResults(validationResults);

    // Print notification summary
    if (sim.notifications.calls.length > 0) {
      console.log(`  Discord notifications: ${sim.notifications.calls.length}`);
      console.log("");
    }
  } finally {
    restoreHandlers();
    interceptor.restore();
    sim.notifications.calls = [];

    // Clear all in-memory bot states
    for (const botId of seeded.botIds) {
      sim.gameSessionManager.clearBotTrade(botId);
    }
  }
}

/**
 * Run all scenarios sequentially.
 */
export async function runAllScenarios(
  sim: SimulationContext,
  config: SimConfig,
): Promise<void> {
  for (const name of Object.keys(SCENARIOS)) {
    await runScenario(name, sim, config);
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
