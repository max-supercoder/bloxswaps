import fs from "node:fs";
import path from "node:path";
import { TradeRole } from "@bloxswaps/database";
import { type CommandParser, createClient, defineScript } from "redis";
import { redisAllocationResultSchema } from "./schemas";
import type {
  BotInventoriesSnapshot,
  RedisAllocationInput,
  RedisAllocationResult,
  SuccessfulRedisAllocationResult,
} from "./types";

export class RedisClient {
  private static readonly ALLOCATE_TRADE_SCRIPT = fs.readFileSync(
    path.join(__dirname, "scripts", "allocate_trade.lua"),
    "utf8",
  );

  private readonly client: ReturnType<typeof this.makeClient>;

  constructor(url: string) {
    this.client = this.makeClient(url);
  }

  private makeClient(url: string) {
    return createClient({
      url,
      scripts: {
        allocateTrade: defineScript({
          NUMBER_OF_KEYS: 0,
          SCRIPT: RedisClient.ALLOCATE_TRADE_SCRIPT,
          parseCommand(parser: CommandParser, payload: RedisAllocationInput) {
            parser.push(JSON.stringify(payload));
          },
          transformReply(reply: string): RedisAllocationResult {
            return redisAllocationResultSchema.parse(JSON.parse(reply));
          },
        }),
      },
    });
  }

  async connect(): Promise<void> {
    await this.client.connect();
  }

  async disconnect(): Promise<void> {
    await this.client.quit();
  }

  /**
   * Escape hatch for third-party libraries that need a raw node-redis client
   * (e.g. connect-redis session stores). Prefer the high-level methods on this
   * class for application code.
   */
  getClient(): ReturnType<typeof this.makeClient> {
    return this.client;
  }

  async allocateTrade(
    input: RedisAllocationInput,
  ): Promise<RedisAllocationResult> {
    return this.client.allocateTrade(input);
  }

  /**
   * Reverse the in-progress reservations and bot load increments from a successful
   * allocation. Pure writes, so a multi/exec gives us atomicity without needing a Lua
   * round-trip.
   */
  async deallocateTrade(
    allocation: SuccessfulRedisAllocationResult["allocation"],
  ): Promise<void> {
    const multi = this.client.multi();
    for (const [botId, botAllocation] of Object.entries(allocation)) {
      for (const item of botAllocation.items) {
        const key =
          item.tradeRole === TradeRole.APP
            ? `bot:${botId}:in_progress_app`
            : `bot:${botId}:in_progress_user`;
        multi.hIncrBy(key, item.itemDetailsId, -item.quantity);
      }
      multi.zIncrBy("bots:load", -1, botId);
    }
    await multi.exec();
  }

  /**
   * Snapshot every registered bot's inventory and in-progress reservations,
   * along with whether each bot is currently live.
   *
   * Returns the raw numbers — projection (e.g. into available quantities with
   * stock-limit math) is the caller's responsibility.
   */
  async fetchBotInventories(): Promise<BotInventoriesSnapshot> {
    const [registeredBots, liveBots] = await Promise.all([
      this.client.sMembers("bots:registered"),
      this.client.sMembers("bots:live"),
    ]);
    const liveBotsSet = new Set(liveBots);

    const promises: Promise<Record<string, string>>[] = [];
    for (const botId of registeredBots) {
      promises.push(this.client.hGetAll(`bot:${botId}:inventory`));
      promises.push(this.client.hGetAll(`bot:${botId}:in_progress_app`));
      promises.push(this.client.hGetAll(`bot:${botId}:in_progress_user`));
    }
    const results = await Promise.all(promises);

    const snapshot: BotInventoriesSnapshot = {};
    let i = 0;
    for (const botId of registeredBots) {
      snapshot[botId] = {
        inventory: this.parseHash(results[i++]),
        inProgressApp: this.parseHash(results[i++]),
        inProgressUser: this.parseHash(results[i++]),
        isLive: liveBotsSet.has(botId),
      };
    }
    return snapshot;
  }

  private parseHash(hash: Record<string, string>): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(hash)) {
      result[key] = parseInt(value, 10) || 0;
    }
    return result;
  }
}
