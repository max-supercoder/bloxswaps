import { env } from "@botops/env.mts";
import {
  DEFAULT_PUSH_SUBJECT,
  PUSH_NOTIFICATION_TTL_SECONDS,
  PUSH_REQUEST_TIMEOUT_MS,
} from "@botops/src/constants/notifications";
import type {
  PushPayload,
  StoredPushSubscription,
} from "@botops/src/types/notification";
import { type RequestOptions, sendNotification, WebPushError } from "web-push";
import { RouteError } from "./errors";
import { deleteSubscription, readSubscriptions } from "./push-subscriptions";

// A console with no keypair is a valid deployment — nothing arms, and the toggle says why
export const pushConfigured = (): boolean =>
  Boolean(env.WEB_PUSH_PUBLIC_KEY && env.WEB_PUSH_PRIVATE_KEY);

// Per request rather than web-push's global setVapidDetails, which is process-wide mutable state
const requestOptions = (): RequestOptions => {
  const { WEB_PUSH_PUBLIC_KEY, WEB_PUSH_PRIVATE_KEY, WEB_PUSH_SUBJECT } = env;
  if (!WEB_PUSH_PUBLIC_KEY || !WEB_PUSH_PRIVATE_KEY) {
    throw new RouteError(
      "WEB_PUSH_PUBLIC_KEY and WEB_PUSH_PRIVATE_KEY must be set before this console can send a notification",
      500,
      true,
    );
  }
  return {
    vapidDetails: {
      subject: WEB_PUSH_SUBJECT ?? DEFAULT_PUSH_SUBJECT,
      publicKey: WEB_PUSH_PUBLIC_KEY,
      privateKey: WEB_PUSH_PRIVATE_KEY,
    },
    TTL: PUSH_NOTIFICATION_TTL_SECONDS,
    timeout: PUSH_REQUEST_TIMEOUT_MS,
  };
};

export const sendPush = async (
  stored: StoredPushSubscription,
  payload: PushPayload,
): Promise<void> => {
  try {
    await sendNotification(
      stored.subscription,
      JSON.stringify(payload),
      requestOptions(),
    );
  } catch (error) {
    // 404/410 is the push service saying the browser threw this subscription away. It will never
    // work again, so it goes now rather than being retried on every alert forever.
    if (
      error instanceof WebPushError &&
      (error.statusCode === 404 || error.statusCode === 410)
    ) {
      await deleteSubscription(stored.subscription.endpoint);
      throw new RouteError(
        "That device's subscription has expired — turn notifications on again there",
        410,
      );
    }
    throw error;
  }
};

// Returns how many devices took it. One dead device must not stop the rest being told.
export const broadcastPush = async (payload: PushPayload): Promise<number> => {
  const subscriptions = await readSubscriptions();
  const results = await Promise.allSettled(
    subscriptions.map((stored) => sendPush(stored, payload)),
  );

  const failed = results.filter((result) => result.status === "rejected");
  for (const result of failed) {
    console.error("botops push delivery failed", result.reason);
  }
  return results.length - failed.length;
};
