import type { Bot } from "@bloxswaps/database";
import { PubSubClient } from "@bloxswaps/pubsub";
import { env } from "@botops/env.mts";
import { RouteError } from "./errors";

type Listener = (botId: Bot["id"]) => void;

// One subscriber per server instance, fanned out — not one Redis connection per open browser tab
const listeners = new Set<Listener>();
let subscription: Promise<unknown> | undefined;

const subscribe = () => {
  const url = env.REDIS_URL;
  if (!url) {
    throw new RouteError(
      "REDIS_URL is not set — the console streams bot deltas from Redis",
      500,
    );
  }

  subscription ??= new PubSubClient(url)
    .subscribe("bot:state", ({ botId }) => {
      for (const listener of listeners) listener(botId);
    })
    .catch((error) => {
      // Cleared so the next reader reconnects rather than awaiting a promise that already failed
      subscription = undefined;
      throw error;
    });
  return subscription;
};

const encoder = new TextEncoder();

// Carries `{ botId }` and nothing else — the browser re-reads that bot from the hash
export const botStateEventStream = async (): Promise<
  ReadableStream<Uint8Array>
> => {
  // Awaited before the stream exists so a Redis failure is a 500, not a silent dead connection
  await subscribe();

  let listener: Listener;
  return new ReadableStream({
    start(controller) {
      listener = (botId) =>
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ botId })}\n\n`),
        );
      listeners.add(listener);
    },
    // An abandoned listener holds its controller for the life of the process
    cancel() {
      listeners.delete(listener);
    },
  });
};
