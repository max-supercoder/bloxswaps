export const SIM_DB_NAME = "bloxswaps_sim";

export const SIM_DATABASE_URL = `postgresql://postgres:password@localhost:5432/${SIM_DB_NAME}`;

export const DEFAULT_CONFIG = {
  /** Number of simulated bots */
  botCount: 13,
  /** Number of simulated users */
  userCount: 200,
  /** Number of distinct items to seed */
  itemCount: 50,
  /** Trades to create for scale tests */
  tradeCount: 500,
  /** Max concurrent trades being processed */
  concurrency: 13,
  /** Duration for sustained load tests (seconds) */
  durationSeconds: 60,
  /** Delay between event steps in happy path (ms) */
  stepDelayMs: 50,
  /** Whether to keep the DB after simulation */
  keepDb: false,
  /** Verbose logging */
  verbose: false,
};

export type SimConfig = typeof DEFAULT_CONFIG;
