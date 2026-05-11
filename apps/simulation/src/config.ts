export const SIM_DB_NAME = "bloxswaps_sim";

export const SIM_DATABASE_URL = `postgresql://postgres:password@localhost:5432/${SIM_DB_NAME}`;

// Redis DB 15 keeps sim keys (bot:*, bots:live, bots:load, bots:registered) clear of
// dev's default DB 0 so the harness never collides with a running app or proxy.
export const SIM_REDIS_DB = 15;
export const SIM_REDIS_URL = `redis://localhost:6379/${SIM_REDIS_DB}`;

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
