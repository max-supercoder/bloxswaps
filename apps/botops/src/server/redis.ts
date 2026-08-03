import type { BotStateSnapshot } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { env } from "@botops/env.mts";
import {
  BOT_CAPTCHA_KEY_PREFIX,
  BOT_STATE_KEY_PREFIX,
  EVENTS_STREAM_KEY,
} from "@botops/src/constants/read-model";
import type { FleetEvent } from "@botops/src/types/fleet-event";
import { createClient } from "redis";
import { z } from "zod";
import { RouteError } from "./errors";

// Every field is JSON-encoded; a bad one throws, because half a snapshot still looks like fleet state
const decodeValue = (key: string, value: string): unknown => {
  try {
    return JSON.parse(value);
  } catch {
    // The value can hold a trade partner's name, so it stays out of the response.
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

// Nullables are load-bearing: null means the producer could not measure the field, so it must parse
const botStateSnapshotSchema = z.object({
  ws: z.object({
    open: z.boolean(),
    lastPongAt: z.number().nullable(),
    missedPongs: z.number().int().nullable(),
  }),
  session: z
    .object({
      inGame: z.boolean(),
      inOwnServer: z.boolean().nullable(),
      lastActivity: z.number(),
    })
    .nullable(),
  lobby: z
    .object({ count: z.number().int(), reconciledAt: z.number() })
    .nullable(),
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
  budgets: z.object({
    block: z.number().int(),
    unblock: z.number().int(),
    unfriend: z.number().int().nullable(),
  }),
  lists: z
    .object({ blocklist: z.number().int(), friends: z.number().int() })
    .nullable(),
  drain: z.boolean().nullable(),
  captcha: z.boolean().nullable(),
  inventorySyncedAt: z.number().nullable(),
}) satisfies z.ZodType<BotStateSnapshot>;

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

// The pending connect is cached, not the client — parallel readers would each build and orphan one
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

// An absent hash is the reading, not a failure: that bot's runtime half renders as unreported
export const readBotSnapshots = async (
  botIds: Bot["id"][],
): Promise<Map<Bot["id"], BotStateSnapshot>> => {
  if (botIds.length === 0) return new Map();

  const redis = await getClient();
  const records = await Promise.all(
    botIds.map(async (botId) => {
      const key = `${BOT_STATE_KEY_PREFIX}${botId}`;
      return { botId, key, fields: await redis.hGetAll(key) };
    }),
  );

  const snapshots = new Map<Bot["id"], BotStateSnapshot>();
  for (const { botId, key, fields } of records) {
    if (Object.keys(fields).length === 0) continue;
    try {
      snapshots.set(
        botId,
        parseRecord(key, botStateSnapshotSchema, decodeFields(key, fields)),
      );
    } catch (error) {
      // One unreadable hash degrades that bot; blanking the fleet would hide the 48 that are fine
      console.error("botops snapshot unreadable", { botId, error });
    }
  }
  return snapshots;
};

// Deleted on resume, so an absent key is the "no captcha" answer rather than a missing record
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
