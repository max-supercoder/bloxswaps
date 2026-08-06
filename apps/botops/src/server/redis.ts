import type { BotStateSnapshot } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { env } from "@botops/env.mts";
import { BOT_STATE_KEY_PREFIX } from "@botops/src/constants/read-model";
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

// A snapshot written before a field existed omits it entirely, and a strict schema would reject the
// whole record — blanking every bot until the bot service republishes. Fill the gap, then parse.
const fillNewFields = (record: Record<string, unknown>) => {
  const session = record.session;
  if (session && typeof session === "object" && !("jobId" in session)) {
    return { ...record, session: { ...session, jobId: null } };
  }
  return record;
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
      // Snapshots written before this field existed have no key at all, and rejecting one would
      // drop that bot from the fleet until the bot service republishes it
      jobId: z.string().nullable(),
      lastActivity: z.number(),
    })
    .nullable(),
  lobby: z
    .object({ count: z.number().int(), reconciledAt: z.number() })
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
  lists: z
    .object({ blocklist: z.number().int(), friends: z.number().int() })
    .nullable(),
  inventorySyncedAt: z.number().nullable(),
  // Input is untrusted JSON off a redis hash, not a BotStateSnapshot — only the parsed output is
}) satisfies z.ZodType<BotStateSnapshot, z.ZodTypeDef, unknown>;

// The pending connect is cached, not the client — parallel readers would each build and orphan one
let clientPromise: Promise<ReturnType<typeof createClient>> | undefined;

// Annotated because node-redis' client type is too large for tsc to serialise into a declaration
export const getRedis = (): Promise<ReturnType<typeof createClient>> => {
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

  const redis = await getRedis();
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
        parseRecord(
          key,
          botStateSnapshotSchema,
          fillNewFields(decodeFields(key, fields)),
        ),
      );
    } catch (error) {
      // One unreadable hash degrades that bot; blanking the fleet would hide the 48 that are fine
      console.error("botops snapshot unreadable", { botId, error });
    }
  }
  return snapshots;
};
