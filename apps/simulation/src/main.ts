// Pin DATABASE_URL and REDIS_URL to the sim namespaces BEFORE any imports that
// might read them (Prisma, ConfigModule). The bot AppModule resolves both via
// ConfigService at construction, so the env must be set before the import chain.
import { SIM_DATABASE_URL, SIM_REDIS_URL } from "./config";

process.env.DATABASE_URL = SIM_DATABASE_URL;
process.env.REDIS_URL = SIM_REDIS_URL;
// API's UserService reads PROXY_KEY for the Roblox proxy at construction time;
// sim never makes those calls (no scenario hits getRobloxUserBy*) but the
// constructor still has to resolve, so satisfy it with a placeholder.
process.env.PROXY_KEY ??= "sim-no-op";
// Suppress noisy NestJS logs during bootstrap
process.env.NODE_ENV = "test";

import "reflect-metadata";
import { Command } from "commander";
import { bootstrapSimulation } from "./bootstrap";
import { DEFAULT_CONFIG, type SimConfig } from "./config";
import { setupDatabase, teardownDatabase } from "./db/setup";
import { getScenarioNames, runAllScenarios, runScenario } from "./runner";

const program = new Command();

program
  .name("bloxswaps-simulation")
  .description(
    "Production simulation & stress test for the BloxSwaps trading platform",
  )
  .version("1.0.0");

program
  .command("run")
  .description("Run simulation scenarios")
  .option("-s, --scenario <name>", "Run a specific scenario (default: all)")
  .option("-t, --trades <count>", "Number of trades for scale tests", "100")
  .option("-c, --concurrency <count>", "Concurrent trades per batch", "13")
  .option("-d, --delay <ms>", "Delay between event steps (ms)", "50")
  .option("-b, --bots <count>", "Number of simulated bots", "13")
  .option("-i, --items <count>", "Number of items to seed in catalog", "50")
  .option("--keep-db", "Keep the database after simulation")
  .option("-v, --verbose", "Verbose logging")
  .action(async (opts) => {
    const config: SimConfig = {
      ...DEFAULT_CONFIG,
      tradeCount: Number.parseInt(opts.trades, 10),
      concurrency: Number.parseInt(opts.concurrency, 10),
      stepDelayMs: Number.parseInt(opts.delay, 10),
      botCount: Number.parseInt(opts.bots, 10),
      itemCount: Number.parseInt(opts.items, 10),
      keepDb: opts.keepDb ?? false,
      verbose: opts.verbose ?? false,
    };

    console.log("=== BloxSwaps Production Simulation ===\n");

    try {
      // Setup database
      await setupDatabase();

      // Bootstrap NestJS with mocked transport
      const sim = await bootstrapSimulation();

      if (opts.scenario) {
        await runScenario(opts.scenario, sim, config);
      } else {
        await runAllScenarios(sim, config);
      }

      // Cleanup — close both Nest apps. Order doesn't matter since they share
      // Postgres/Redis state, not in-memory state.
      await Promise.all([sim.app.close(), sim.apiApp.close()]);

      if (!config.keepDb) {
        await teardownDatabase();
      } else {
        console.log(`Database kept: ${SIM_DATABASE_URL}`);
      }

      console.log("\n=== Simulation Complete ===");
    } catch (err) {
      console.error("Simulation failed:", err);
      process.exit(1);
    }
  });

program
  .command("setup")
  .description("Set up simulation database only (create + migrate)")
  .action(async () => {
    try {
      await setupDatabase();
      console.log("Database ready.");
    } catch (err) {
      console.error("Setup failed:", err);
      process.exit(1);
    }
  });

program
  .command("teardown")
  .description("Drop the simulation database")
  .action(async () => {
    try {
      await teardownDatabase();
      console.log("Database dropped.");
    } catch (err) {
      console.error("Teardown failed:", err);
      process.exit(1);
    }
  });

program
  .command("list")
  .description("List available scenarios")
  .action(() => {
    console.log("Available scenarios:");
    for (const name of getScenarioNames()) {
      console.log(`  - ${name}`);
    }
  });

program.parse();
