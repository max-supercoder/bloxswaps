import { createHash } from "node:crypto";
import { PUSH_SUBSCRIPTIONS_KEY } from "@botops/src/constants/notifications";
import type {
  PushSubscriptionJson,
  StoredPushSubscription,
} from "@botops/src/types/notification";
import type { Operator } from "@botops/src/types/operator";
import { z } from "zod";
import { RouteError } from "./errors";
import { getRedis } from "./redis";

// Input is whatever a browser posted, not a PushSubscriptionJson — only the parsed output is one
const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
}) satisfies z.ZodType<PushSubscriptionJson, z.ZodTypeDef, unknown>;

const storedSchema = z.object({
  subscription: subscriptionSchema,
  email: z.string(),
  createdAt: z.number(),
}) satisfies z.ZodType<StoredPushSubscription, z.ZodTypeDef, unknown>;

// A push endpoint is a URL hundreds of characters long, so its digest is the hash field. Stable, so
// re-enabling notifications in the same browser overwrites that device's row instead of adding one.
const subscriptionField = (endpoint: PushSubscriptionJson["endpoint"]) =>
  createHash("sha256").update(endpoint).digest("hex");

const parseStored = (field: string, value: string): StoredPushSubscription => {
  let decoded: unknown;
  try {
    decoded = JSON.parse(value);
  } catch {
    throw new RouteError(`Push subscription ${field} is not JSON`, 502);
  }

  const result = storedSchema.safeParse(decoded);
  if (!result.success) {
    throw new RouteError(
      `Push subscription ${field} is not a subscription this console can send to`,
      502,
    );
  }
  return result.data;
};

// A body that is not JSON at all is the same operator mistake as one with no subscription in it
const readBody = (request: Request): Promise<unknown> =>
  request.json().catch(() => null);

export const parsePushSubscription = async (
  request: Request,
): Promise<PushSubscriptionJson> => {
  const result = subscriptionSchema.safeParse(await readBody(request));
  if (!result.success) {
    throw new RouteError(
      "That is not a push subscription this console can send to",
      400,
    );
  }
  return result.data;
};

export const parsePushEndpoint = async (
  request: Request,
): Promise<PushSubscriptionJson["endpoint"]> => {
  const { endpoint } = ((await readBody(request)) ?? {}) as {
    endpoint?: unknown;
  };
  if (typeof endpoint !== "string" || endpoint.length === 0) {
    throw new RouteError("An endpoint is required", 400);
  }
  return endpoint;
};

export const saveSubscription = async (
  subscription: PushSubscriptionJson,
  email: Operator["email"],
): Promise<StoredPushSubscription> => {
  const stored: StoredPushSubscription = {
    subscription,
    email,
    createdAt: Date.now(),
  };
  const redis = await getRedis();
  await redis.hSet(
    PUSH_SUBSCRIPTIONS_KEY,
    subscriptionField(subscription.endpoint),
    JSON.stringify(stored),
  );
  return stored;
};

export const deleteSubscription = async (
  endpoint: PushSubscriptionJson["endpoint"],
): Promise<void> => {
  const redis = await getRedis();
  await redis.hDel(PUSH_SUBSCRIPTIONS_KEY, subscriptionField(endpoint));
};

export const readSubscription = async (
  endpoint: PushSubscriptionJson["endpoint"],
): Promise<StoredPushSubscription> => {
  const redis = await getRedis();
  const field = subscriptionField(endpoint);
  const value = await redis.hGet(PUSH_SUBSCRIPTIONS_KEY, field);
  if (!value) {
    throw new RouteError(
      "This browser is not subscribed — turn notifications on for this device first",
      404,
    );
  }
  return parseStored(field, value);
};

export const readSubscriptions = async (): Promise<
  StoredPushSubscription[]
> => {
  const redis = await getRedis();
  const fields = await redis.hGetAll(PUSH_SUBSCRIPTIONS_KEY);

  const stored: StoredPushSubscription[] = [];
  for (const [field, value] of Object.entries(fields)) {
    try {
      stored.push(parseStored(field, value));
    } catch (error) {
      // One unreadable row must not silence the alert for every other device on the list
      console.error("botops push subscription unreadable", { field, error });
    }
  }
  return stored;
};
