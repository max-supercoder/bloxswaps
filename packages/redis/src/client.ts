import fs from "node:fs";
import path from "node:path";
import type { BotStateSnapshot, RefreshSession } from "@bloxswaps/common";
import type { Bot, BotTrade, ItemDetails } from "@bloxswaps/database";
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
  /**
   * Dedicated socket for the inventory fan-out. node-redis returns replies in
   * request order on a single socket, so a multi-megabyte snapshot sharing the
   * main client would stall every session read and allocateTrade queued behind it.
   */
  private readonly readClient: ReturnType<typeof this.makeClient>;

  constructor(url: string) {
    this.client = this.makeClient(url);
    this.readClient = this.client.duplicate();
    // node-redis throws on an unhandled "error" — failures surface at the call site.
    this.readClient.on("error", () => undefined);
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
    await Promise.all([this.client.connect(), this.readClient.connect()]);
  }

  async disconnect(): Promise<void> {
    await Promise.all([this.client.quit(), this.readClient.quit()]);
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

  // The user is in this leg's bot lobby — blocks user-initiated cancellation of
  // the leg until they leave, the key expires, or the leg terminates.
  async markBotTradeJoined(
    botTradeId: BotTrade["id"],
    ttlMs: number,
  ): Promise<void> {
    await this.client.set(`bot_trade:${botTradeId}:joined`, "1", { PX: ttlMs });
  }

  async clearBotTradeJoined(botTradeId: BotTrade["id"]): Promise<void> {
    await this.client.del(`bot_trade:${botTradeId}:joined`);
  }

  /** The subset of the given legs whose bot lobby the user is currently in. */
  async joinedBotTrades(
    botTradeIds: BotTrade["id"][],
  ): Promise<Set<BotTrade["id"]>> {
    if (botTradeIds.length === 0) return new Set();
    const flags = await this.client.mGet(
      botTradeIds.map((botTradeId) => `bot_trade:${botTradeId}:joined`),
    );
    return new Set(botTradeIds.filter((_, i) => flags[i] !== null));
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
    // Zero-quantity entries are stored as an absent field, not a 0 — a retained
    // zero is a permanent tombstone that every fan-out read then pays for. Only
    // exact zeroes; a negative is an anomaly and stays visible (as in apply_settlement).
    const entries = Object.entries(items).filter(([, qty]) => qty !== 0);
    const keptFields = new Set(entries.map(([field]) => field));
    const fieldsToDelete = existingFields.filter((f) => !keptFields.has(f));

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
   * The item ids currently in a bot's inventory hash. Read before a sync to catch
   * the items the incoming snapshot drops — they still need a quantity republish.
   */
  async getBotInventoryItemIds(botId: Bot["id"]): Promise<ItemDetails["id"][]> {
    return this.client.hKeys(`bot:${botId}:inventory`);
  }

  /** A single bot's inventory quantities. The per-bot read of fetchBotInventories. */
  async getBotInventory(
    botId: Bot["id"],
  ): Promise<Record<ItemDetails["id"], number>> {
    return this.parseHash(await this.client.hGetAll(`bot:${botId}:inventory`));
  }

  /**
   * Dead-man switch: replace bots:live with the given set and refresh its TTL
   * in a single multi/exec. Caller refreshes on a shorter cadence than ttlSeconds;
   * if the caller crashes the set expires and live inventory drops to zero.
   */
  async setBotsLive(botIds: Bot["id"][], ttlSeconds: number): Promise<void> {
    const multi = this.client.multi();
    multi.del("bots:live");
    if (botIds.length) {
      multi.sAdd("bots:live", botIds);
      multi.expire("bots:live", ttlSeconds);
    }
    await multi.exec();
  }

  /**
   * Registered set is permanent — disabled bots' inventories still count toward
   * stock-limit checks, so every bot id goes in (no enabled filter).
   */
  async registerBots(botIds: Bot["id"][]): Promise<void> {
    if (!botIds.length) return;
    await this.client.sAdd("bots:registered", botIds);
  }

  /**
   * Seed a bot's load score on connect. NX so it never clobbers the live score the
   * API mutates via ZINCRBY on allocate/settle.
   */
  async seedBotLoad(botId: Bot["id"], load: number): Promise<void> {
    await this.client.zAdd(
      "bots:load",
      { score: load, value: botId },
      { NX: true },
    );
  }

  /**
   * Live bots ordered by least in-progress load — the same bots:load / bots:live
   * source trade allocation uses. Offline bots are dropped: a user joining one
   * would sit in an empty server.
   */
  async getLiveBotsByLoad(): Promise<Bot["id"][]> {
    const [byLoad, liveBotIds] = await Promise.all([
      this.client.zRange("bots:load", 0, -1),
      this.client.sMembers("bots:live"),
    ]);
    const live = new Set<Bot["id"]>(liveBotIds);
    return byLoad.filter((botId) => live.has(botId));
  }

  /**
   * Lobby occupancy dead-man switch: refreshed by the bot's lobby reconcile
   * loop; expires on its own if the bot dies without cleaning up.
   */
  async setBotLobbyCount(
    botId: Bot["id"],
    playerCount: number,
    ttlSeconds: number,
  ): Promise<void> {
    // Guards the wire contract (bot:lobby demands a non-negative integer) at the storage boundary.
    if (!Number.isInteger(playerCount) || playerCount < 0)
      throw new Error(`Invalid lobby player count: ${playerCount}`);
    await this.client.set(`bot:${botId}:lobby`, playerCount.toString(), {
      EX: ttlSeconds,
    });
  }

  async clearBotLobbyCount(botId: Bot["id"]): Promise<void> {
    await this.client.del(`bot:${botId}:lobby`);
  }

  /** Snapshot live bots' lobby occupancy — expired, missing, or malformed counts are skipped. */
  async fetchBotLobbyCounts(): Promise<Record<Bot["id"], number>> {
    const liveBots = await this.client.sMembers("bots:live");
    if (liveBots.length === 0) return {};

    const counts = await this.client.mGet(
      liveBots.map((botId) => `bot:${botId}:lobby`),
    );
    const snapshot: Record<Bot["id"], number> = {};
    for (const [i, botId] of liveBots.entries()) {
      const raw = counts[i];
      if (raw === null) continue;
      const count = Number(raw);
      if (Number.isInteger(count) && count >= 0) snapshot[botId] = count;
    }
    return snapshot;
  }

  /**
   * The ops console's per-bot read model — the runtime half only; identity stays on the `bot` row.
   * Dead-man switch like bots:live: a dead bot service expires the console's fleet instead of
   * leaving it stale on screen.
   */
  async setBotState(
    botId: Bot["id"],
    state: BotStateSnapshot,
    ttlSeconds: number,
  ): Promise<void> {
    const fields: Record<string, string> = {};
    for (const [field, value] of Object.entries(state)) {
      // The reader JSON.parses every field and undefined is not JSON — no reading means null
      if (value === undefined)
        throw new Error(`Bot state field "${field}" is undefined, not null`);
      fields[field] = JSON.stringify(value);
    }

    const key = `bot:state:${botId}`;
    const multi = this.client.multi();
    multi.hSet(key, fields);
    multi.expire(key, ttlSeconds);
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
      this.readClient.sMembers("bots:registered"),
      this.readClient.sMembers("bots:live"),
    ]);
    const liveBotsSet = new Set(liveBots);

    const promises: Promise<Record<string, string>>[] = [];
    for (const botId of registeredBots) {
      promises.push(this.readClient.hGetAll(`bot:${botId}:inventory`));
      promises.push(this.readClient.hGetAll(`bot:${botId}:in_progress_app`));
      promises.push(this.readClient.hGetAll(`bot:${botId}:in_progress_user`));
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

  /** Each item's last *recorded* stock state, so change detection never reads Postgres. */
  async getStockLastState(): Promise<Record<ItemDetails["id"], string>> {
    return this.client.hGetAll("item-stock:last");
  }

  /** Advance the change-detection baseline for the items recorded this tick. */
  async setStockLastState(
    states: Record<ItemDetails["id"], string>,
  ): Promise<void> {
    await this.client.hSet("item-stock:last", states);
  }

  /**
   * Single-writer guard for the item stock recorder — its cron fires on every API
   * instance. Self-expiring and never released: releasing a lock that already expired
   * mid-run would hand a second instance a lock this one still believes it holds.
   */
  async acquireStockTickLock(ttlMs: number): Promise<boolean> {
    const acquired = await this.client.set("item-stock:recorder-lock", "1", {
      NX: true,
      PX: ttlMs,
    });
    return acquired === "OK";
  }

  /**
   * The session behind a refresh token, or null if it never existed or has expired. Written
   * whenever tokens are minted, so it carries the same user data - and the same staleness - as
   * the access token issued alongside it.
   */
  async getRefreshSession(tokenHash: string): Promise<RefreshSession | null> {
    const session = await this.client.get(`refresh-token:${tokenHash}`);
    return session ? (JSON.parse(session) as RefreshSession) : null;
  }

  /** Store a refresh token's session. Auto dies after ttlMs. */
  async setRefreshToken(
    tokenHash: string,
    session: RefreshSession,
    ttlMs: number,
  ) {
    await this.client.set(
      `refresh-token:${tokenHash}`,
      JSON.stringify(session),
      { PX: ttlMs },
    );
  }

  /**
   * Delete a refresh token
   */
  async deleteRefreshToken(tokenHash: string) {
    await this.client.del(`refresh-token:${tokenHash}`);
  }

  private parseHash(hash: Record<string, string>): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(hash)) {
      result[key] = parseInt(value, 10) || 0;
    }
    return result;
  }
}
