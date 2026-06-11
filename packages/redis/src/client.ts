import fs from "node:fs";
import path from "node:path";
import {
  type Bot,
  type BotTrade,
  type ItemDetails,
  type Trade,
  type TradeItem,
  TradeRole,
} from "@bloxswaps/database";
import { type CommandParser, createClient, defineScript } from "redis";
import { redisAllocationResultSchema } from "./schemas";
import type {
  BotInventoriesSnapshot,
  BotTradeSettlementInput,
  RedisAllocationInput,
  RedisAllocationResult,
  SuccessfulRedisAllocationResult,
} from "./types";

export class RedisClient {
  private static readonly ALLOCATE_TRADE_SCRIPT = fs.readFileSync(
    path.join(__dirname, "scripts", "allocate_trade.lua"),
    "utf8",
  );
  private static readonly APPLY_SETTLEMENT_SCRIPT = fs.readFileSync(
    path.join(__dirname, "scripts", "apply_settlement.lua"),
    "utf8",
  );
  private static readonly DEALLOCATE_TRADE_SCRIPT = fs.readFileSync(
    path.join(__dirname, "scripts", "deallocate_trade.lua"),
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
        applyBotTradeSettlement: defineScript({
          NUMBER_OF_KEYS: 0,
          SCRIPT: RedisClient.APPLY_SETTLEMENT_SCRIPT,
          parseCommand(
            parser: CommandParser,
            payload: BotTradeSettlementInput,
          ) {
            parser.push(JSON.stringify(payload));
          },
          transformReply(reply: string): { applied: boolean; clamped: number } {
            return JSON.parse(reply);
          },
        }),
        deallocateTrade: defineScript({
          NUMBER_OF_KEYS: 0,
          SCRIPT: RedisClient.DEALLOCATE_TRADE_SCRIPT,
          parseCommand(
            parser: CommandParser,
            allocation: SuccessfulRedisAllocationResult["allocation"],
          ) {
            parser.push(JSON.stringify(allocation));
          },
          transformReply(reply: string): { clamped: number } {
            return JSON.parse(reply);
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

  // Release the per-user "one in-progress trade at a time" lock from allocate_trade.lua.
  async releaseUserTradeLock(userId: string): Promise<void> {
    await this.client.del(`user:${userId}:trade_lock`);
  }

  // The user has joined a bot's game for this trade — blocks user-initiated
  // cancellation until the key expires or the trade terminates.
  async markTradeJoined(tradeId: Trade["id"], ttlMs: number): Promise<void> {
    await this.client.set(`trade:${tradeId}:joined`, "1", { PX: ttlMs });
  }

  async isTradeJoined(tradeId: Trade["id"]): Promise<boolean> {
    return (await this.client.exists(`trade:${tradeId}:joined`)) === 1;
  }

  /**
   * Reverse the in-progress reservations and bot load increments from a successful
   * allocation. Runs as a Lua script so each counter is floored at 0 atomically — a
   * double-release (a cancel racing the settle of the same leg) must not go negative,
   * or allocation would read it as phantom available stock.
   */
  async deallocateTrade(
    allocation: SuccessfulRedisAllocationResult["allocation"],
  ): Promise<void> {
    const { clamped } = await this.client.deallocateTrade(allocation);
    if (clamped > 0)
      console.warn(
        `[RESERVATION_CLAMP] deallocateTrade floored ${clamped} negative counter(s) for bots ${Object.keys(allocation).join(", ")}`,
      );
  }

  /**
   * Post-completion settlement: applies the bot inventory delta and optionally
   * releases the in-progress reservation in a single atomic Lua script.
   * Idempotent via a marker key keyed on botTradeId — safe to retry from a
   * bullmq job after partial-success crashes.
   */
  async applyBotTradeSettlement(
    input: BotTradeSettlementInput,
  ): Promise<{ applied: boolean }> {
    const { applied, clamped } =
      await this.client.applyBotTradeSettlement(input);
    if (clamped > 0)
      console.warn(
        `[RESERVATION_CLAMP] settlement floored ${clamped} negative counter(s) for bot ${input.botId}`,
      );
    return { applied };
  }

  /** Apply the inventory changes from a completed bot trade. */
  async settleBotTradeInventory(
    botTrade: BotTrade & { items: TradeItem[] },
  ): Promise<void> {
    const { botId } = botTrade;
    const multi = this.client.multi();
    const inventoryKey = `bot:${botId}:inventory`;
    for (const item of botTrade.items) {
      const delta =
        item.tradeRole === TradeRole.APP ? -item.quantity : item.quantity;
      multi.hIncrBy(inventoryKey, item.itemDetailsId, delta);
    }
    await multi.exec();
  }

  /**
   * Replace the bot's inventory hash with the given snapshot via diff-and-apply
   * inside a single multi/exec, so the hash is never temporarily empty —
   * stock-limit reads racing the sync window never see a zeroed bot.
   */
  async syncBotInventory(
    botId: Bot["id"],
    items: Record<ItemDetails["id"], number>,
  ): Promise<void> {
    const key = `bot:${botId}:inventory`;
    const existingFields = await this.client.hKeys(key);
    const newFields = new Set(Object.keys(items));
    const fieldsToDelete = existingFields.filter((f) => !newFields.has(f));

    const entries = Object.entries(items);
    if (entries.length === 0 && fieldsToDelete.length === 0) return;

    const multi = this.client.multi();
    if (entries.length > 0) {
      const payload: Record<ItemDetails["id"], string> = {};
      for (const [field, qty] of entries) payload[field] = qty.toString();
      multi.hSet(key, payload);
    }
    if (fieldsToDelete.length > 0) multi.hDel(key, fieldsToDelete);
    await multi.exec();
  }

  /**
   * Dead-man switch: replace bots:live with the given set and refresh its TTL
   * in a single multi/exec. Caller refreshes on a shorter cadence than ttlSeconds;
   * if the caller crashes the set expires and live inventory drops to zero.
   */
  async setBotsLive(botIds: Bot["id"][], ttlSeconds: number): Promise<void> {
    const multi = this.client.multi();
    multi.del("bots:live");
    if (botIds.length > 0) {
      multi.sAdd("bots:live", botIds);
      multi.expire("bots:live", ttlSeconds);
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
