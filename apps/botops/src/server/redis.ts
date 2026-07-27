import { LOBBY_COUNT_TTL_SECONDS } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { env } from "@botops/env.mts";
import {
  BOT_CAPTCHA_KEY_PREFIX,
  BOT_STATE_KEY_PREFIX,
  botLobbyKey,
  EVENTS_STREAM_KEY,
  LIVE_BOTS_KEY,
} from "@botops/src/constants/read-model";
import type { BotLobbyState, BotState } from "@botops/src/types/bot-state";
import type { FleetEvent } from "@botops/src/types/fleet-event";
import { createClient } from "redis";
import { z } from "zod";
import { RouteError } from "./errors";

// Redis stores no types, so the writer JSON-encodes every hash field, stream field and string value.
// A value that is not JSON, or a record that does not match the contract, throws — half a snapshot
// on an ops console is worse than none, because it still looks like fleet state.
const decodeValue = (key: string, value: string): unknown => {
  try {
    return JSON.parse(value);
  } catch {
    // The value can hold a cookie state or a trade partner's name, so it stays out of the response.
    console.error("botops redis decode failed", { key, value });
    throw new RouteError(`Redis ${key} is not JSON`, 502);
  }
};

const decodeFields = (key: string, fields: Record<string, string>) => {
  const decoded: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(fields)) {
    decoded[field] = decodeValue(`${key} field "${field}"`, value);
  }
  return decoded;
};

const parseRecord = <T>(key: string, schema: z.ZodType<T>, record: unknown) => {
  const result = schema.safeParse(record);
  if (!result.success) {
    throw new RouteError(
      `Redis ${key} does not match the read model: ${result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`).join("; ")}`,
      502,
    );
  }
  return result.data;
};

// Mirrors BotState exactly, nullables included: a producer that cannot measure a field says so
// rather than sending a zero.
const botStateSchema = z.object({
  botId: z.string().min(1),
  name: z.string().min(1),
  enabled: z.boolean(),
  lobbyOwner: z.boolean(),
  host: z.string().min(1),
  ip: z.string().min(1),
  adbPort: z.number().int().nullable(),
  placeId: z.string().nullable(),
  linkCode: z.string().nullable(),
  ws: z.object({
    open: z.boolean(),
    lastPongAt: z.number().nullable(),
    missedPongs: z.number().int().nullable(),
  }),
  session: z
    .object({
      inGame: z.boolean(),
      inOwnServer: z.boolean(),
      lastActivity: z.number(),
    })
    .nullable(),
  lobby: z
    .object({ count: z.number().int(), reconciledAt: z.number() })
    .nullable(),
  cookie: z.object({
    inRotation: z.number().int(),
    state: z.enum(["ok", "expiring", "rejected"]).nullable(),
    expiresAt: z.number().nullable(),
    last401At: z.number().nullable(),
  }),
  emulator: z
    .object({ adbOk: z.boolean(), bootedAt: z.number().nullable() })
    .nullable(),
  recovery: z
    .object({
      attempt: z.number().int(),
      reconnecting: z.boolean(),
      lastAttemptAt: z.number(),
    })
    .nullable(),
  trade: z
    .object({
      botTradeId: z.number().int(),
      robloxUsername: z.string(),
      startedAt: z.number().nullable(),
    })
    .nullable(),
  budgets: z
    .object({
      block: z.number().int(),
      unblock: z.number().int(),
      unfriend: z.number().int(),
    })
    .nullable(),
  lists: z
    .object({ blocklist: z.number().int(), friends: z.number().int() })
    .nullable(),
  drain: z.boolean().nullable(),
  captcha: z.boolean().nullable(),
  inventorySyncedAt: z.number().nullable(),
}) satisfies z.ZodType<BotState>;

const fleetEventSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "trade.started",
    "trade.completed",
    "trade.cancelled",
    "ws.connected",
    "ws.disconnected",
    "ws.pong_missed",
    "adb.connect_failed",
    "emulator.restart",
    "cookie.401",
    "captcha.detected",
    "lobby.reconcile",
    "block.queued",
    "block.applied",
    "inventory.sync",
    "vip.reset",
    "settlement.corrupt",
  ]),
  severity: z.enum(["error", "warn", "info", "debug"]),
  message: z.string(),
  occurredAt: z.number(),
  botId: z.string().nullable(),
  cancelReason: z
    .enum([
      "USER_CANCELLED",
      "DECLINED_IN_GAME",
      "PLAYER_LEFT",
      "PARENT_TRADE_INACTIVE",
      "FRAUD_DETECTED",
      "BOT_ITEMS_MISMATCHED",
      "USER_MISSING_ITEMS",
      "BOT_MISSING_ITEMS",
      "BOT_INVENTORY_UNAVAILABLE",
      "BOT_TIMEOUT",
      "TRADE_EXPIRED",
      "USER_BANNED",
    ])
    .nullable(),
}) satisfies z.ZodType<FleetEvent>;

// The pending connect is what is cached, not the resolved client: /api/fleet reads bot and host
// state in parallel, and caching only the result lets every concurrent caller build its own client
// and orphan all but the last. A rejected connect or a closed client clears it so the next read
// reconnects instead of reusing a dead one.
let clientPromise: Promise<ReturnType<typeof createClient>> | undefined;

const getClient = () => {
  const url = env.REDIS_URL;
  if (!url) {
    throw new RouteError(
      "REDIS_URL is not set — the console reads fleet liveness from Redis",
      500,
    );
  }

  clientPromise ??= (async () => {
    const client = createClient({ url });
    // node-redis throws on an unhandled "error"; every command surfaces its own failure to the caller.
    client.on("error", (error) => console.error("botops redis error", error));
    client.on("end", () => {
      clientPromise = undefined;
    });
    await client.connect();
    return client;
  })().catch((error) => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
};

// bots:live is the fleet's dead-man switch: apps/bot rewrites the whole set every 10s under a 90s
// ttl, so membership is the platform's own answer to "is this bot's socket open". An expired set
// reads as every bot down, which is what a dead bot service means.
export const readLiveBotIds = async (): Promise<Set<Bot["id"]>> => {
  const redis = await getClient();
  return new Set(await redis.sMembers(LIVE_BOTS_KEY));
};

// Same semantics as RedisClient.fetchBotLobbyCounts: a missing or malformed count is skipped, never
// read as 0. The bot counts itself, so a live lobby is always >= 1 and an absent key means the
// lobby is gone — the caller renders that as unknown, not as an empty server.
export const readLobbyStates = async (
  botIds: Bot["id"][],
): Promise<Map<Bot["id"], BotLobbyState>> => {
  if (botIds.length === 0) return new Map();

  const redis = await getClient();
  const keys = botIds.map(botLobbyKey);
  // node-redis writes every command queued in the same tick in one packet, so the ttl reads cost
  // one round trip alongside the MGET rather than one each.
  const [counts, ttls] = await Promise.all([
    redis.mGet(keys),
    Promise.all(keys.map((key) => redis.pTTL(key))),
  ]);

  const now = Date.now();
  const ttlMs = LOBBY_COUNT_TTL_SECONDS * 1_000;
  const lobbies = new Map<Bot["id"], BotLobbyState>();
  for (const [index, botId] of botIds.entries()) {
    const raw = counts[index];
    const ttl = ttls[index];
    // An absent key answers null, and a negative pTTL is "no expiry" or "key gone" — either way the
    // write time is unknowable, and the stored count carries no timestamp to fall back on.
    if (!raw || ttl === undefined || ttl < 0) continue;

    const count = Number(raw);
    if (!Number.isInteger(count) || count < 0) continue;
    lobbies.set(botId, { count, reconciledAt: now - (ttlMs - ttl) });
  }
  return lobbies;
};

// bot:state:<botId> is the read model ARCHITECTURE.md specifies, and nothing writes it yet. When the
// producer lands its snapshot WINS over the record fleet.ts derives: it is the bot's own account of
// itself, where the derived one can only ever report identity, socket liveness, lobby occupancy and
// the open leg. Until then this returns empty and the derived record is all there is.
export const readBotSnapshots = async (
  botIds: Bot["id"][],
): Promise<Map<Bot["id"], BotState>> => {
  if (botIds.length === 0) return new Map();

  const redis = await getClient();
  const records = await Promise.all(
    botIds.map(async (botId) => {
      const key = `${BOT_STATE_KEY_PREFIX}${botId}`;
      return { botId, key, fields: await redis.hGetAll(key) };
    }),
  );

  const snapshots = new Map<Bot["id"], BotState>();
  for (const { botId, key, fields } of records) {
    if (Object.keys(fields).length === 0) continue;
    snapshots.set(
      botId,
      parseRecord(key, botStateSchema, decodeFields(key, fields)),
    );
  }
  return snapshots;
};

// bot:captcha:<botId> holds the epoch ms the challenge was first seen and is deleted on resume,
// so its absence is the "no captcha" answer rather than a missing record.
export const readCaptchaSince = async (
  botId: Bot["id"],
): Promise<number | null> => {
  const redis = await getClient();
  const key = `${BOT_CAPTCHA_KEY_PREFIX}${botId}`;
  const value = await redis.get(key);
  if (value === null) return null;
  return parseRecord(key, z.number(), decodeValue(key, value));
};

// Newest first, so the caller can hand events[0].id straight back as the next `after` cursor.
export const readEvents = async (
  after: FleetEvent["id"] | null,
  count: number,
): Promise<FleetEvent[]> => {
  const redis = await getClient();
  // XRANGE is inclusive at both ends, so "(" makes the cursor exclusive.
  const entries = after
    ? (
        await redis.xRange(EVENTS_STREAM_KEY, `(${after}`, "+", {
          COUNT: count,
        })
      ).reverse()
    : await redis.xRevRange(EVENTS_STREAM_KEY, "+", "-", { COUNT: count });

  return entries.map((entry) =>
    parseRecord(EVENTS_STREAM_KEY, fleetEventSchema, {
      ...decodeFields(EVENTS_STREAM_KEY, entry.message),
      id: entry.id,
    }),
  );
};
